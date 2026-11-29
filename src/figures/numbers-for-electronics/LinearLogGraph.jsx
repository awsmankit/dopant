import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { axisFraction, axisValue, fmt } from './numbersModel.js';

// I = 9 V ÷ R for R from 100 Ω to 1 MΩ. Click an axis to switch it between linear and log spacing
// (the change is animated); drag the dot along the curve and read both values off the axes.

const V = 9;
const RX = [100, 1e6];
const IY = [9e-6, 0.09];
const W = 460;
const H = 330;
const M = { l: 72, r: 24, t: 32, b: 62 };
const PW = W - M.l - M.r;
const PH = H - M.t - M.b;
const POINTS = [100, 1e3, 10e3, 100e3, 1e6];

// Position along an axis, blending linear (m = 0, starting at zero) into log (m = 1).
function frac(v, [min, max], m) {
  const lin = v / max;
  const lg = v <= 0 ? 0 : axisFraction(Math.max(v, min), [min, max], true);
  return (1 - m) * lin + m * lg;
}
const xAt = (r, mx) => M.l + frac(r, RX, mx) * PW;
const yAt = (i, my) => M.t + PH - frac(i, IY, my) * PH;

function useMorph(target) {
  const reduced = useReducedMotion();
  const [m, setM] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (reduced) return undefined;
    const start = performance.now();
    const m0 = from.current;
    let raf;
    const tick = (now) => {
      const k = Math.min(1, (now - start) / 600);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      const v = m0 + (target - m0) * e;
      from.current = v;
      setM(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, reduced]);
  return reduced ? target : m;
}

const X_TICKS = { lin: [0, 250e3, 500e3, 750e3, 1e6], log: [100, 1e3, 10e3, 100e3, 1e6] };
const Y_TICKS = { lin: [0, 0.03, 0.06, 0.09], log: [1e-5, 1e-4, 1e-3, 1e-2] };

function AxisButton({ x, y, w, h, label, onClick }) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      style={{ cursor: 'pointer' }}
    >
      <rect x={x} y={y} width={w} height={h} rx="8" fill={ui.accent} opacity="0.07" stroke={ui.accent} strokeOpacity="0.5" strokeDasharray="4 4" />
    </g>
  );
}

export default function LinearLogGraph() {
  const svgRef = useRef(null);
  const [xLog, setXLog] = useState(true);
  const [yLog, setYLog] = useState(false);
  const mx = useMorph(xLog ? 1 : 0);
  const my = useMorph(yLog ? 1 : 0);
  const [u, setU] = useState(0.5); // position along the curve: log fraction of R
  const r = axisValue(u, RX, true);
  const amps = V / r;

  const curve = [];
  for (let k = 0; k <= 240; k++) {
    const rr = axisValue(k / 240, RX, true);
    curve.push(`${xAt(rr, mx).toFixed(1)},${yAt(V / rr, my).toFixed(1)}`);
  }

  // Invert a pointer x to a position along the curve (the mapping is monotonic, so bisect).
  const uFromX = (x) => {
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2;
      if (xAt(axisValue(mid, RX, true), mx) < x) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const snap = (uu) => {
    const v = Math.min(1, Math.max(0, uu));
    const rr = Number(axisValue(v, RX, true).toPrecision(2));
    return axisFraction(rr, RX, true);
  };

  // Label a marked point only when it is clear of the previous label (they pile up on a linear axis).
  const labelled = POINTS.reduce((acc, v) => {
    const x = xAt(v, mx);
    if (!acc.length || x - acc[acc.length - 1].x > 46) acc.push({ v, x });
    return acc;
  }, []).map((p) => p.v);
  const kind = (b) => (b ? 'log' : 'linear');

  return (
    <FigureFrame
      title="Reading a graph, on linear and log axes"
      kind="interactive"
      hint="Drag the orange dot along the curve. Then click an axis (the dashed strip) to switch it between linear and log."
      caption="On a linear axis, 100 Ω, 1 kΩ and 10 kΩ crowd into the left edge. On a log axis every step of × 10 is the same distance, so all of them are readable. With both axes log, the curve is a straight line."
      description={`Current from 9 V against resistance. X axis ${kind(xLog)}, y axis ${kind(yLog)}. The dot is at ${fmt(r, 'Ω')} and ${fmt(amps, 'A')}.`}
      controls={
        <>
          <Readout label="Resistance (x)" value={fmt(r, 'Ω')} />
          <Readout label="Current (y)" value={fmt(amps, 'A')} tone="good" />
          <Readout label="x axis" value={kind(xLog)} />
          <Readout label="y axis" value={kind(yLog)} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Current against resistance">
        {/* plot frame */}
        <rect x={M.l} y={M.t} width={PW} height={PH} fill="#fffaf0" stroke={ui.grid} />
        {['lin', 'log'].map((set) => {
          const op = set === 'log' ? mx : 1 - mx;
          return X_TICKS[set].map((v) => (
            <g key={`x${set}${v}`} opacity={op}>
              <line x1={xAt(v, mx)} x2={xAt(v, mx)} y1={M.t} y2={M.t + PH} stroke={ui.grid} />
              <Label x={xAt(v, mx)} y={M.t + PH + 17} anchor="middle" size={11}>
                {fmt(v, 'Ω', 2)}
              </Label>
            </g>
          ));
        })}
        {['lin', 'log'].map((set) => {
          const op = set === 'log' ? my : 1 - my;
          return Y_TICKS[set].map((v) => (
            <g key={`y${set}${v}`} opacity={op}>
              <line x1={M.l} x2={M.l + PW} y1={yAt(v, my)} y2={yAt(v, my)} stroke={ui.grid} />
              <Label x={M.l - 7} y={yAt(v, my) + 4} anchor="end" size={11}>
                {fmt(v, 'A', 2)}
              </Label>
            </g>
          ));
        })}
        <AxisButton x={M.l - 4} y={M.t + PH + 2} w={PW + 8} h={38} label={`x axis is ${kind(xLog)}. Press to switch.`} onClick={() => setXLog((b) => !b)} />
        <AxisButton x={2} y={M.t - 4} w={M.l - 6} h={PH + 8} label={`y axis is ${kind(yLog)}. Press to switch.`} onClick={() => setYLog((b) => !b)} />
        <Label x={M.l + PW / 2} y={H - 6} anchor="middle" size={12} color={ui.ink} weight={700}>
          resistance R, {kind(xLog)} axis (click to switch)
        </Label>
        <Label x={8} y={16} size={12} color={ui.ink} weight={700}>
          current I = 9 V ÷ R, {kind(yLog)} axis (click the left strip to switch)
        </Label>

        <polyline points={curve.join(' ')} fill="none" stroke={ui.blue} strokeWidth="2.6" strokeLinejoin="round" />
        {POINTS.map((v) => {
          const x = xAt(v, mx);
          const y = yAt(V / v, my);
          const show = labelled.includes(v);
          return (
            <g key={v}>
              <circle cx={x} cy={y} r="4.5" fill={ui.blue} stroke="#fff" strokeWidth="1.5" />
              {show && (
                <Label
                  x={x > M.l + PW - 40 ? x - 7 : x + 7}
                  y={y < M.t + 20 ? y + 16 : y - 8}
                  anchor={x > M.l + PW - 40 ? 'end' : 'start'}
                  size={10.5}
                  color={ui.blue}
                  weight={700}
                >
                  {fmt(v, 'Ω', 2)}
                </Label>
              )}
            </g>
          );
        })}

        {/* read-off guides from the dot to each axis */}
        <line x1={xAt(r, mx)} x2={xAt(r, mx)} y1={yAt(amps, my)} y2={M.t + PH} stroke={ui.accent} strokeDasharray="4 3" />
        <line x1={M.l} x2={xAt(r, mx)} y1={yAt(amps, my)} y2={yAt(amps, my)} stroke={ui.accent} strokeDasharray="4 3" />
        <DragHandle
          svgRef={svgRef}
          x={xAt(r, mx)}
          y={yAt(amps, my)}
          axis="xy"
          label="Point on the curve"
          valueText={`${fmt(r, 'Ω')}, ${fmt(amps, 'A')}`}
          onDrag={({ x }) => setU(snap(uFromX(x)))}
          onStep={(dir, big) => setU((uu) => snap(uu + dir * (big ? 0.25 : 0.025)))}
        />
      </SchematicSvg>
    </FigureFrame>
  );
}
