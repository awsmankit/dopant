import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Toggle } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear, log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { useWidth } from './circuitHooks.js';
import { AGE_OF_UNIVERSE, META, YEAR, deltaV, humanTime, mtbf, perDecade, resolveTime, sup } from './metastabilityModel.js';

// Left: the node difference of a metastable latch grows exponentially from where it started, so a tiny
// start only costs a little more time. Right: the MTBF of the chapter's synchroniser example against
// the resolution time S. The learner drags the starting difference and the resolution time.

const V_LEGAL = 0.5; // illustrative "legal level" for the node difference
const T_SPAN = 400e-12;
const STARTS = [100e-3, 1e-3, 1e-6, 1e-12];
const TABLE = [0.2e-9, 0.3e-9, 0.5e-9, 1e-9];

function volts(v) {
  if (v >= 1) return `${v.toPrecision(2)} V`;
  if (v >= 1e-3) return `${Number((v * 1e3).toPrecision(2))} mV`;
  if (v >= 1e-6) return `${Number((v * 1e6).toPrecision(2))} µV`;
  if (v >= 1e-9) return `${Number((v * 1e9).toPrecision(2))} nV`;
  return `${Number((v * 1e12).toPrecision(2))} pV`;
}
const ps = (t) => `${Math.round(t * 1e12)} ps`;
const decadeLabel = (e) => (e === 0 ? '1' : `10${sup(e)}`);

export default function MetastabilityResolution() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 620;
  const [dv0, setDv0] = useState(1e-6);
  const [s, setS] = useState(0.5e-9);
  const [slowTau, setSlowTau] = useState(false);

  const PW = 360; // panel width
  const PH = 290;
  const W = narrow ? PW + 20 : 2 * PW + 50;
  const H = narrow ? 2 * PH + 60 : PH + 30;
  const ox2 = narrow ? 10 : PW + 40;
  const oy2 = narrow ? PH + 40 : 0;

  // left panel scales
  const L = { l: 62, r: 14, t: 34, b: 40 };
  const lx = linear([0, T_SPAN], [10 + L.l, 10 + PW - L.r]);
  const ly = log10([1e-12, 1], [PH - L.b, L.t]);
  const tRes = resolveTime(dv0, V_LEGAL);
  const lineEnd = (v0) => Math.min(T_SPAN, resolveTime(v0, 1));

  // right panel scales
  const R = { l: 62, r: 14, t: 34, b: 40 };
  const rx = linear([0, 1.2e-9], [ox2 + R.l, ox2 + PW - R.r]);
  const ry = log10([1, 1e40], [oy2 + PH - R.b, oy2 + R.t]);
  const curve = (tau) => {
    const pts = [];
    for (let i = 0; i <= 240; i++) {
      const si = (1.2e-9 * i) / 240;
      const m = mtbf(si, { ...META, tau });
      if (m < 1 || m > 1e40) continue;
      pts.push(`${pts.length ? 'L' : 'M'}${rx(si).toFixed(1)},${ry(m).toFixed(1)}`);
    }
    return pts.join('');
  };
  const m = mtbf(s);
  const mClamped = Math.min(1e40, Math.max(1, m));
  const sFloor = META.tau * Math.log(2e6); // where MTBF = 1 s

  const refs = [
    { v: 60, label: '1 minute' },
    { v: YEAR, label: '1 year' },
    { v: AGE_OF_UNIVERSE, label: 'age of the universe' },
  ];

  return (
    <FigureFrame
      title="Metastability resolves exponentially, and MTBF grows exponentially"
      kind="interactive"
      hint="Drag the orange dot on the left to start the latch closer to balance, and the one on the right to give it more time to settle."
      caption="A 1000× smaller starting difference only adds about 69 ps (τ ln 1000), but nothing bounds how long the very rare near-perfect balance takes. Giving the flip-flop more time pays off enormously: every extra 23 ps multiplies the mean time between failures by ten."
      illustrative="the 0.5 V legal level and the starting differences are chosen for the drawing; τ, TW, FC and FD are the chapter's example (τ = 10 ps, TW = 20 ps, FC = 1 GHz, FD = 100 MHz), not a specific process."
      description={`Left: node difference on a log axis from 1 pV to 1 V against time from 0 to 400 ps, with τ = 10 ps. Starting from ${volts(dv0)}, the difference reaches the 0.5 V legal level after ${ps(tRes)}. Right: MTBF = e^(S/τ)/(TW·FC·FD) against resolution time S from 0 to 1.2 ns. At S = ${(s * 1e9).toFixed(2)} ns the MTBF is ${humanTime(m)}. Table points: 0.2 ns gives 243 s, 0.3 ns about 62 days, 0.5 ns about 8 × 10^7 years, 1 ns about 4 × 10^29 years.${slowTau ? ' With τ doubled to 20 ps, 1 ns gives only about 8 × 10^7 years.' : ''}`}
      controls={
        <>
          <Readout label="Starts at" value={volts(dv0)} />
          <Readout label="Decides after" value={ps(tRes)} />
          <Readout label="Resolution time S" value={`${(s * 1e9).toFixed(2)} ns`} />
          <Readout label="MTBF" value={humanTime(m)} tone={m > 100 * YEAR ? 'good' : m < YEAR ? 'bad' : undefined} />
          <Toggle label="Also show τ = 20 ps (low voltage, cold)" checked={slowTau} onChange={setSlowTau} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Metastable resolution and MTBF plots">
          {/* ---------- left panel ---------- */}
          <text x={10} y={16} fontSize="13" fontWeight="800" fill={ui.ink}>How long the latch takes to decide</text>
          {[-12, -9, -6, -3, 0].map((e) => (
            <g key={e}>
              <line x1={lx(0)} x2={lx(T_SPAN)} y1={ly(10 ** e)} y2={ly(10 ** e)} stroke={ui.grid} />
              <text x={lx(0) - 6} y={ly(10 ** e) + 4} textAnchor="end" fontSize="10" fill={ui.ink2}>{volts(10 ** e)}</text>
            </g>
          ))}
          {[0, 100, 200, 300, 400].map((t) => (
            <g key={t}>
              <line x1={lx(t * 1e-12)} x2={lx(t * 1e-12)} y1={ly(1)} y2={ly(1e-12)} stroke={ui.grid} />
              <text x={lx(t * 1e-12)} y={PH - L.b + 15} textAnchor="middle" fontSize="10" fill={ui.ink2}>{t}</text>
            </g>
          ))}
          <text x={(lx(0) + lx(T_SPAN)) / 2} y={PH - 6} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>time after the clock edge (ps)</text>
          <text transform={`translate(20 ${(ly(1) + ly(1e-12)) / 2}) rotate(-90)`} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>node difference ΔV (log scale)</text>
          <line x1={lx(0)} x2={lx(T_SPAN)} y1={ly(V_LEGAL)} y2={ly(V_LEGAL)} stroke={ui.ok} strokeWidth="1.6" strokeDasharray="6 4" />
          <text x={lx(T_SPAN) - 4} y={ly(V_LEGAL) + 14} textAnchor="end" fontSize="10.5" fontWeight="700" fill={ui.ok}>legal level: decided</text>
          {STARTS.map((v0) => (
            <g key={v0}>
              <line x1={lx(0)} y1={ly(v0)} x2={lx(lineEnd(v0))} y2={ly(Math.min(1, deltaV(v0, lineEnd(v0))))} stroke={ui.ink2} strokeWidth="1.3" opacity="0.45" />
              <circle cx={lx(resolveTime(v0, V_LEGAL))} cy={ly(V_LEGAL)} r="2.5" fill={ui.ink2} opacity="0.6" />
            </g>
          ))}
          <line x1={lx(0)} y1={ly(dv0)} x2={lx(lineEnd(dv0))} y2={ly(Math.min(1, deltaV(dv0, lineEnd(dv0))))} stroke={ui.accent} strokeWidth="3" />
          <line x1={lx(tRes)} x2={lx(tRes)} y1={ly(V_LEGAL)} y2={ly(1e-12)} stroke={ui.accent} strokeDasharray="3 3" />
          <circle cx={lx(tRes)} cy={ly(V_LEGAL)} r="5" fill={ui.ok} stroke="#fff" strokeWidth="1.5" />
          <text x={Math.min(lx(tRes) + 6, lx(T_SPAN) - 70)} y={ly(1e-11)} fontSize="11" fontWeight="800" fill={ui.accent}>
            {ps(tRes)}
          </text>
          <text x={lx(T_SPAN) - 4} y={ly(3e-12)} textAnchor="end" fontSize="10" fill={ui.ink2}>slope: ×10 every {ps(perDecade())} (τ = 10 ps)</text>
          <DragHandle
            svgRef={svgRef}
            x={lx(0)}
            y={ly(dv0)}
            axis="y"
            label="Starting difference between the latch nodes"
            valueText={volts(dv0)}
            onDrag={(pt) => setDv0(Math.min(0.3, Math.max(1e-12, ly.invert(pt.y))))}
            onStep={(dir, big) => setDv0(Math.min(0.3, Math.max(1e-12, dv0 * 10 ** (dir * (big ? 1 : 0.25)))))}
          />

          {/* ---------- right panel ---------- */}
          <text x={ox2} y={oy2 + 16} fontSize="13" fontWeight="800" fill={ui.ink}>Mean time between failures</text>
          {[0, 10, 20, 30, 40].map((e) => (
            <g key={e}>
              <line x1={rx(0)} x2={rx(1.2e-9)} y1={ry(10 ** e)} y2={ry(10 ** e)} stroke={ui.grid} />
              <text x={rx(0) - 6} y={ry(10 ** e) + 4} textAnchor="end" fontSize="10" fill={ui.ink2}>{decadeLabel(e)} s</text>
            </g>
          ))}
          {[0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2].map((t) => (
            <g key={t}>
              <line x1={rx(t * 1e-9)} x2={rx(t * 1e-9)} y1={ry(1e40)} y2={ry(1)} stroke={ui.grid} />
              <text x={rx(t * 1e-9)} y={oy2 + PH - R.b + 15} textAnchor="middle" fontSize="10" fill={ui.ink2}>{t.toFixed(1)}</text>
            </g>
          ))}
          <text transform={`translate(${ox2 + 4} ${(ry(1) + ry(1e40)) / 2}) rotate(-90)`} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>MTBF (log scale)</text>
          <text x={(rx(0) + rx(1.2e-9)) / 2} y={oy2 + PH - 6} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>resolution time S (ns)</text>
          {refs.map((r) => (
            <g key={r.label}>
              <line x1={rx(0)} x2={rx(1.2e-9)} y1={ry(r.v)} y2={ry(r.v)} stroke={ui.blue} strokeDasharray="4 4" opacity="0.7" />
              <text x={rx(0) + 4} y={ry(r.v) - 4} fontSize="10" fill={ui.blue}>{r.label}</text>
            </g>
          ))}
          {slowTau && (
            <>
              <path d={curve(20e-12)} fill="none" stroke={ui.ink2} strokeWidth="2" strokeDasharray="6 4" />
              <text x={rx(1.2e-9) - 4} y={ry(mtbf(1.2e-9, { ...META, tau: 20e-12 })) + 18} textAnchor="end" fontSize="10.5" fontWeight="700" fill={ui.ink2}>τ = 20 ps</text>
            </>
          )}
          <path d={curve(META.tau)} fill="none" stroke={ui.ink} strokeWidth="2.5" />
          {TABLE.map((t) => (
            <g key={t}>
              <circle cx={rx(t)} cy={ry(mtbf(t))} r="4" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
              <text x={rx(t) + 8} y={ry(mtbf(t)) + 12} fontSize="9.5" fill={ui.ink2}>{t === 1e-9 || Math.abs(s - t) < 2e-11 ? '' : humanTime(mtbf(t))}</text>
              {t === 1e-9 && Math.abs(s - t) >= 2e-11 && (
                <text x={rx(t) - 8} y={ry(mtbf(t)) - 2} textAnchor="end" fontSize="9.5" fill={ui.ink2}>{humanTime(mtbf(t))}</text>
              )}
            </g>
          ))}
          <line x1={rx(s)} x2={rx(s)} y1={ry(mClamped)} y2={ry(1)} stroke={ui.accent} strokeDasharray="3 3" />
          <text x={Math.min(rx(s) + 12, ox2 + PW - R.r - 128)} y={ry(mClamped) + 20} textAnchor="start" fontSize="11.5" fontWeight="800" fill={ui.accent} stroke="#fbeed6" strokeWidth="4" paintOrder="stroke">{humanTime(m)}</text>
          <DragHandle
            svgRef={svgRef}
            x={rx(s)}
            y={ry(mClamped)}
            axis="x"
            label="Resolution time S"
            valueText={`${(s * 1e9).toFixed(2)} nanoseconds, MTBF ${humanTime(m)}`}
            onDrag={(pt) => setS(Math.min(1.2e-9, Math.max(sFloor, Math.round(rx.invert(pt.x) * 1e11) / 1e11)))}
            onStep={(dir, big) => setS(Math.min(1.2e-9, Math.max(sFloor, s + dir * (big ? 1e-10 : 1e-11))))}
          />
        </svg>
      </div>
    </FigureFrame>
  );
}
