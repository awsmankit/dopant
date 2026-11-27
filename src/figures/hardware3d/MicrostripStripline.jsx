import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { materials, ui } from '../kit/theme.js';
import { WORKED, microstripZ0, diffMicrostrip, couplingFactor, striplineZ0, maxWidthFor, microstripWidthFor } from './impedanceModel.js';

// Two board cross-sections that share one geometry. The learner drags the trace edge (W), the top of
// the dielectric or the upper plane (H) and the second trace of the pair (S); the impedances come from
// the TI curve fits in impedanceModel.js.
const VW = 460;
const VH = 280;
const K = 420; // px per mm, the same in both drawings
const CX = VW / 2;
const COPPER = materials.copper.color;
const DIEL = '#e3cf9b';
const FAB_MIN = 0.1; // mm, the PCB chapter's 2-layer minimum trace and space (0.09 mm multilayer)

const H_MIN = 0.05;
const H_MAX = 0.2;
const W_MAX = 0.36;
const W_MIN = 0.05;
const S_MIN = 0.05;
const S_MAX = 0.3;
// Keep W at or below 2H (and the pair inside the drawing), where these curve fits are normally used.
const wMax = (g) => Math.min(W_MAX, 2 * g.h, maxWidthFor(g));
const FORMULA = { margin: '0 6px 6px', fontSize: '0.85rem', lineHeight: 1.4, color: ui.ink2 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mm = (v) => `${v.toFixed(3).replace(/0$/, '')} mm`;

// Odd-mode field of a microstrip pair: lines leave the + trace and end on the plane or on the − trace,
// through the dielectric and through the air. A sketch of the shape, not a field solution.
function pairPaths(aX0, aX1, bX0, bX1, yTop, yBot, planeY, gap) {
  const d = [];
  const ym = (yTop + yBot) / 2;
  for (const [x0, x1] of [[aX0, aX1], [bX0, bX1]]) {
    for (let i = 1; i <= 3; i++) {
      const x = x0 + ((x1 - x0) * i) / 4;
      d.push(`M${x},${yBot}L${x},${planeY}`);
    }
  }
  for (const [xe, side] of [[aX0, -1], [bX1, 1]]) {
    for (const f of [0.5, 1.1, 1.9]) {
      const reach = gap * f;
      d.push(`M${xe},${ym}Q${xe + side * reach},${ym} ${xe + side * reach * 1.15},${planeY}`);
    }
    const xt = xe - side * Math.min(6, (aX1 - aX0) / 4);
    const out = gap * 2.4 + 10;
    d.push(`M${xt},${yTop}C${xt},${yTop - gap * 1.2 - 8} ${xe + side * out},${yTop - gap * 0.9 - 6} ${xe + side * out * 1.05},${planeY}`);
  }
  // Between the traces: straight across, arcs over the top (air) and dips through the dielectric.
  d.push(`M${aX1},${ym}L${bX0},${ym}`);
  const span = bX0 - aX1;
  for (const f of [0.35, 0.8]) {
    const lift = (span / 2 + gap * 0.6) * f + 6;
    d.push(`M${aX1 - 4},${yTop}C${aX1 - 4},${yTop - lift} ${bX0 + 4},${yTop - lift} ${bX0 + 4},${yTop}`);
  }
  for (const f of [0.3, 0.6]) {
    const dip = Math.min(planeY - yBot - 3, (span / 2 + gap) * f);
    d.push(`M${aX1 - 3},${yBot}C${aX1 - 3},${yBot + dip} ${bX0 + 3},${yBot + dip} ${bX0 + 3},${yBot}`);
  }
  return d;
}

// Field lines from a trace (x0..x1, yTop..yBot) to a plane at planeY. `up` sends lines into the space
// above the trace (air for a microstrip). Drawn shapes only: no number is read from them.
function fieldPaths(x0, x1, yTop, yBot, planeY, gap) {
  const d = [];
  const n = 3;
  for (let i = 1; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / (n + 1);
    d.push(`M${x},${yBot}L${x},${planeY}`);
  }
  for (const side of [-1, 1]) {
    const xe = side < 0 ? x0 : x1;
    const ym = (yTop + yBot) / 2;
    for (const f of [0.5, 1.1, 1.9]) {
      const reach = gap * f;
      d.push(`M${xe},${ym}Q${xe + side * reach},${ym} ${xe + side * reach * 1.15},${planeY}`);
    }
    // From the top surface, out and round to the plane.
    const xt = xe - side * Math.min(6, (x1 - x0) / 4);
    const out = gap * 2.6 + 10;
    d.push(`M${xt},${yTop}C${xt},${yTop - gap * 1.2 - 8} ${xe + side * out},${yTop - gap * 0.9 - 6} ${xe + side * out * 1.05},${planeY}`);
  }
  return d;
}

function Microstrip({ g, setG, svgRef }) {
  const planeY = 222;
  const diTop = planeY - g.h * K;
  const tPx = g.t * K;
  const wPx = g.w * K;
  const sPx = g.s * K;
  const aX0 = CX - sPx / 2 - wPx;
  const aX1 = CX - sPx / 2;
  const bX0 = CX + sPx / 2;
  const bX1 = bX0 + wPx;
  const yTop = diTop - tPx;
  const z0 = microstripZ0(g);
  const zd = diffMicrostrip(g);
  const gap = g.h * K;
  const setW = (w) => setG((o) => ({ ...o, w: clamp(w, W_MIN, wMax(o)) }));
  const setS = (s) => setG((o) => ({ ...o, s: clamp(s, S_MIN, S_MAX) }));
  const setH = (h) => setG((o) => {
    const nh = clamp(h, H_MIN, H_MAX);
    return { ...o, h: nh, w: Math.min(o.w, wMax({ ...o, h: nh })) };
  });

  return (
    <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${VW} ${VH}`} role="group" aria-label="Microstrip pair cross-section">
      <text x="12" y="22" fontSize="17" fontWeight="800" fill={ui.ink}>Microstrip (outer layer)</text>
      <text x="12" y="42" fontSize="13" fill={ui.ink2}>air above, one plane below</text>
      <text x={VW - 16} y={diTop - 36} textAnchor="end" fontSize="14" fill={ui.ink2}>air, εr = 1</text>
      {/* dielectric and plane */}
      <rect x="10" y={diTop} width={VW - 20} height={planeY - diTop} fill={DIEL} />
      <text x="16" y={planeY - 6} fontSize="13" fill={ui.ink2}>dielectric, εr = {g.er}</text>
      <rect x="10" y={planeY} width={VW - 20} height="10" fill={COPPER} />
      <text x={VW - 16} y={planeY + 26} textAnchor="end" fontSize="14" fill={ui.ink2}>ground plane</text>
      {/* fields */}
      <defs>
        <clipPath id="ms-micro-clip">
          <rect x="10" y="48" width={VW - 20} height={planeY - 48} />
        </clipPath>
      </defs>
      <g fill="none" stroke={ui.blue} strokeWidth="1.1" opacity="0.55" clipPath="url(#ms-micro-clip)">
        {pairPaths(aX0, aX1, bX0, bX1, yTop, diTop, planeY, gap).map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      {/* traces */}
      <rect x={aX0} y={yTop} width={wPx} height={tPx} fill={COPPER} stroke="#7a4421" strokeWidth="0.8" />
      <rect x={bX0} y={yTop} width={wPx} height={tPx} fill={COPPER} stroke="#7a4421" strokeWidth="0.8" />
      <text x={(aX0 + aX1) / 2} y={yTop - 6} textAnchor="middle" fontSize="13" fontWeight="700" fill={ui.ink}>+</text>
      <text x={(bX0 + bX1) / 2} y={yTop - 6} textAnchor="middle" fontSize="13" fontWeight="700" fill={ui.ink}>−</text>
      {/* dimensions */}
      <g fontSize="14" fill={ui.ink} stroke="none">
        <line x1={aX0} x2={aX1} y1={yTop - 30} y2={yTop - 30} stroke={ui.ink2} />
        <text x={(aX0 + aX1) / 2} y={yTop - 35} textAnchor="middle" fontWeight="700">W</text>
        <line x1={aX1} x2={bX0} y1={yTop - 18} y2={yTop - 18} stroke={ui.ink2} />
        <text x={CX} y={yTop - 22} textAnchor="middle" fontWeight="700">S</text>
        <line x1={bX1 + 26} x2={bX1 + 26} y1={diTop} y2={planeY} stroke={ui.ink2} />
        <text x={bX1 + 31} y={(diTop + planeY) / 2 + 4} fontWeight="700">H</text>
      </g>
      <DragHandle
        svgRef={svgRef}
        x={aX0}
        y={yTop + tPx / 2}
        axis="x"
        label="Trace width W"
        valueText={`W ${mm(g.w)}, Z0 ${z0.toFixed(1)} ohms`}
        onDrag={(p) => setW((aX1 - p.x) / K)}
        onStep={(dir, big) => setW(g.w - dir * (big ? 0.05 : 0.005))}
      />
      <DragHandle
        svgRef={svgRef}
        x={bX1 - wPx / 2}
        y={yTop + tPx / 2}
        axis="x"
        label="Spacing S: drag the second trace"
        valueText={`S ${mm(g.s)}, differential ${zd.toFixed(1)} ohms`}
        onDrag={(p) => setS((2 * (p.x - wPx / 2 - CX)) / K)}
        onStep={(dir, big) => setS(g.s + dir * (big ? 0.05 : 0.005))}
      />
      <DragHandle
        svgRef={svgRef}
        x={VW - 40}
        y={diTop}
        axis="y"
        label="Dielectric height H"
        valueText={`H ${mm(g.h)}, Z0 ${z0.toFixed(1)} ohms`}
        onDrag={(p) => setH((planeY - p.y) / K)}
        onStep={(dir, big) => setH(g.h + dir * (big ? 0.05 : 0.005))}
      />
    </svg>
  );
}

function Stripline({ g, setG, svgRef }) {
  const botY = 244;
  const tPx = g.t * K;
  const hPx = g.h * K;
  const traceBot = botY - hPx;
  const traceTop = traceBot - tPx;
  const topY = traceTop - hPx;
  const wPx = g.w * K;
  const x0 = CX - wPx / 2;
  const x1 = CX + wPx / 2;
  const z = striplineZ0(g);
  const setW = (w) => setG((o) => ({ ...o, w: clamp(w, W_MIN, wMax(o)) }));
  const setH = (h) => setG((o) => {
    const nh = clamp(h, H_MIN, H_MAX);
    return { ...o, h: nh, w: Math.min(o.w, wMax({ ...o, h: nh })) };
  });
  // Mirror the microstrip lines for the half above the trace.
  // Keep the straight and fringe lines (drop the arcs over the top, which only a microstrip has).
  const down = fieldPaths(x0, x1, traceTop, traceBot, botY, hPx).filter((_, i) => i < 3 || i % 4 !== 2);
  const mirror = (d) => d.replace(/(-?\d+(\.\d+)?),(-?\d+(\.\d+)?)/g, (_, x, __, y) => `${x},${(2 * ((traceTop + traceBot) / 2) - Number(y)).toFixed(2)}`);
  const lines = [...down, ...down.map(mirror)];

  return (
    <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${VW} ${VH}`} role="group" aria-label="Stripline cross-section">
      <text x="12" y="22" fontSize="17" fontWeight="800" fill={ui.ink}>Stripline (inner layer)</text>
      <text x="12" y="42" fontSize="13" fill={ui.ink2}>dielectric all round, planes above and below</text>
      <defs>
        <clipPath id="ms-strip-clip">
          <rect x="10" y={topY} width={VW - 20} height={botY - topY} />
        </clipPath>
      </defs>
      <rect x="10" y={topY - 10} width={VW - 20} height="10" fill={COPPER} />
      <rect x="10" y={topY} width={VW - 20} height={botY - topY} fill={DIEL} />
      <rect x="10" y={botY} width={VW - 20} height="10" fill={COPPER} />
      <text x={VW - 16} y={botY + 28} textAnchor="end" fontSize="14" fill={ui.ink2}>ground planes</text>
      <g fill="none" stroke={ui.blue} strokeWidth="1.1" opacity="0.55" clipPath="url(#ms-strip-clip)">
        {lines.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <rect x={x0} y={traceTop} width={wPx} height={tPx} fill={COPPER} stroke="#7a4421" strokeWidth="0.8" />
      <g fontSize="14" fill={ui.ink}>
        <line x1={x1 + 60} x2={x1 + 60} y1={traceBot} y2={botY} stroke={ui.ink2} />
        <text x={x1 + 65} y={(traceBot + botY) / 2 + 4} fontWeight="700">H</text>
        <line x1={x1 + 60} x2={x1 + 60} y1={topY} y2={traceTop} stroke={ui.ink2} />
        <text x={x1 + 65} y={(topY + traceTop) / 2 + 4} fontWeight="700">H</text>
      </g>
      <DragHandle
        svgRef={svgRef}
        x={x1}
        y={(traceTop + traceBot) / 2}
        axis="x"
        label="Trace width W"
        valueText={`W ${mm(g.w)}, stripline Z0 ${z.toFixed(1)} ohms`}
        onDrag={(p) => setW((2 * (p.x - CX)) / K)}
        onStep={(dir, big) => setW(g.w + dir * (big ? 0.05 : 0.005))}
      />
      <DragHandle
        svgRef={svgRef}
        x={VW - 40}
        y={topY - 5}
        axis="y"
        label="Dielectric height H (upper plane)"
        valueText={`H ${mm(g.h)}, stripline Z0 ${z.toFixed(1)} ohms`}
        onDrag={(p) => setH((traceTop - p.y) / K)}
        onStep={(dir, big) => setH(g.h + dir * (big ? 0.05 : 0.005))}
      />
    </svg>
  );
}

export default function MicrostripStripline() {
  const [g, setG] = useState(WORKED);
  const msRef = useRef(null);
  const slRef = useRef(null);
  const z0 = microstripZ0(g);
  const zd = diffMicrostrip(g);
  const zs = striplineZ0(g);
  const tooFine = g.w < FAB_MIN - 1e-9 || g.s < FAB_MIN - 1e-9;
  const diffTone = Math.abs(zd - 100) <= 5 ? 'good' : Math.abs(zd - 100) > 15 ? 'bad' : undefined;

  return (
    <FigureFrame
      title="Trace geometry sets the impedance"
      kind="interactive"
      hint="Drag the orange dots: the trace edge (W), the second trace (S) and the dielectric top or upper plane (H). Can you keep the pair near 100 Ω?"
      caption="Impedance comes from the shape, not the length: a wider trace or a thinner dielectric lowers it, and burying the same trace between two planes (stripline) lowers it further. Pulling the pair's traces closer couples them and lowers the differential impedance."
      illustrative="drawn to scale across the section (420 px per mm) with εr = 4.2 and 1 oz copper (T = 0.035 mm), keeping W at or below 2H; field lines are sketched, not solved. The formulas are the TI LVDS manual's approximate curve fits; a fabricator's field solver gives the real numbers."
      description={`Left: a microstrip pair, two copper traces of width ${mm(g.w)} and thickness 0.035 mm, spaced ${mm(g.s)} apart on a dielectric ${mm(g.h)} thick above a ground plane, with air above. Each trace's impedance is ${z0.toFixed(1)} ohms and the pair's differential impedance is ${zd.toFixed(1)} ohms. Right: the same trace width inside the dielectric with a plane ${mm(g.h)} above and below, a stripline, at ${zs.toFixed(1)} ohms. The chapter's worked example, W 0.12 mm, S 0.15 mm, H 0.1 mm, gives 55.8 ohms per trace and 98.9 ohms differential; W 0.148 mm alone gives 50 ohms.`}
      controls={
        <>
          <Readout label="W / S / H" value={`${g.w.toFixed(3)} / ${g.s.toFixed(3)} / ${g.h.toFixed(3)} mm`} tone={tooFine ? 'bad' : undefined} />
          <Readout label="Microstrip, each trace" value={`${z0.toFixed(1)} Ω`} />
          <Readout label="Pair, differential (target 100 Ω)" value={`${zd.toFixed(1)} Ω`} tone={diffTone} />
          <Readout label="Stripline, same W and H" value={`${zs.toFixed(1)} Ω`} />
          {tooFine && <p className="fk-hint" style={{ flexBasis: '100%' }}>Below about 0.10 mm the trace or gap is under a typical fabricator's minimum.</p>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, flexBasis: '100%' }}>
            <Button onClick={() => setG(WORKED)}>Worked example: 100 Ω pair</Button>
            <Button onClick={() => setG({ ...WORKED, w: Number(microstripWidthFor(50, WORKED).toFixed(3)) })}>50 Ω single trace</Button>
            <Button onClick={() => setG({ ...WORKED, h: 0.2, w: Number(microstripWidthFor(50, { ...WORKED, h: 0.2 }).toFixed(2)) })}>50 Ω on a 0.2 mm dielectric</Button>
          </div>
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '8px 8px 0' }}>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <Microstrip g={g} setG={setG} svgRef={msRef} />
          <p style={FORMULA}>Z0 = 87 / √(εr + 1.41) × ln[5.98 H / (0.8 W + T)]</p>
          <p style={FORMULA}>Zdiff = 2 Z0 × [1 − 0.48 e^(−0.96 S/H)] = 2 × {z0.toFixed(1)} × {couplingFactor(g).toFixed(3)}</p>
        </div>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <Stripline g={g} setG={setG} svgRef={slRef} />
          <p style={FORMULA}>Z0 = 60 / √εr × ln[4B / (0.67π (0.8 W + T))], with B = 2H + T</p>
        </div>
      </div>
    </FigureFrame>
  );
}
