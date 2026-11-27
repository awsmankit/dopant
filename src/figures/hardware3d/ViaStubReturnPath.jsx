import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { materials, ui } from '../kit/theme.js';
import { BOARD, STACK, layerDepth, stub, slotDetour } from './viaModel.js';

// Left: a 6-layer board in cross-section. A signal goes down a via from layer 1 to layer 3; the barrel
// below is the stub. The learner drags the back-drill up to remove it and clicks the ground vias to
// add or remove them. Right: a top view where the learner drags a clock trace across a plane slot.
const COPPER = materials.copper.color;
const DIEL = '#e3cf9b';
const HOLE = '#3a2a1e';
const RET = ui.blue;
const SIG = ui.accent;
const STUB = ui.bad;

// ---- cross-section geometry (px)
const XW = 484;
const XH = 372;
const K = 150; // px per mm of board thickness
const TOP = 84;
const BOT = TOP + BOARD * K;
const X0 = 80;
const X1 = XW - 14;
const VIA = 268;
const GND = [VIA - 102, VIA + 102];
const CU = 5; // drawn copper thickness
const BARREL = 16;
const EXIT = 2; // the signal leaves on layer 3
const ly = (i) => TOP + layerDepth(i) * K;

// ---- top view geometry (mm, then px)
const S = 7; // px per mm
const PLANE = { w: 40, h: 36 };
const SLOT = { x0: 18.5, x1: 20.5, y0: 6, y1: 30 };
const TX = 20; // left margin, px
const TY = 60; // top margin, px

function Arrow({ x, y, dir = 'left', color }) {
  const s = 6;
  const d = {
    left: `M${x + s},${y - s}L${x},${y}L${x + s},${y + s}`,
    right: `M${x - s},${y - s}L${x},${y}L${x - s},${y + s}`,
    up: `M${x - s},${y + s}L${x},${y}L${x + s},${y + s}`,
    down: `M${x - s},${y - s}L${x},${y}L${x + s},${y - s}`,
  }[dir];
  return <path d={d} fill="none" stroke={color} strokeWidth="2" />;
}

function CrossSection({ drill, setDrill, gnd, toggleGnd, svgRef }) {
  const st = stub(EXIT, drill);
  const exitY = ly(EXIT);
  const drillTop = BOT - st.drill * K;
  const stubTop = exitY + CU / 2;
  // The nearest ground via the layer-4 return current can climb (right one first: the return comes from the right).
  const climb = gnd[1] ? GND[1] : gnd[0] ? GND[0] : null;
  const loopX0 = climb === null ? X0 : Math.min(climb, VIA);
  const loopX1 = climb === null ? VIA : Math.max(climb, VIA);

  const plane = (i, role) => {
    const y = ly(i);
    const gaps = [[VIA, 22]];
    if (role === 'power') GND.forEach((g) => gaps.push([g, 16]));
    // plane copper broken by antipads around vias that must not connect
    const pts = [X0, ...gaps.sort((a, b) => a[0] - b[0]).flatMap(([x, r]) => [x - r, x + r]), X1];
    const segs = [];
    for (let k = 0; k < pts.length; k += 2) segs.push([pts[k], pts[k + 1]]);
    return segs.map(([a, b], k) => <rect key={`${i}-${k}`} x={a} y={y - CU / 2} width={b - a} height={CU} fill={COPPER} />);
  };

  return (
    <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${XW} ${XH}`} role="group" aria-label="Six-layer board cross-section with a signal via">
      <text x="10" y="22" fontSize="16" fontWeight="800" fill={ui.ink}>Side view: a signal changes layer</text>
      <text x="10" y="42" fontSize="14" fill={ui.ink2}>1.6 mm, 6-layer board, cut through the via</text>
      {/* loop area between the signal and its return */}
      <rect x={loopX0} y={ly(1)} width={loopX1 - loopX0} height={ly(3) - ly(1)} fill={climb === null ? ui.bad : ui.ok} opacity="0.13" />
      <rect x={X0} y={TOP} width={X1 - X0} height={BOT - TOP} fill={DIEL} opacity="0.75" style={{ mixBlendMode: 'multiply' }} />
      {/* layers */}
      {STACK.map((l, i) => (
        <g key={l.id}>
          <text x="4" y={ly(i) + 5} fontSize="14" fill={ui.ink2} fontWeight={i === 0 || i === EXIT ? 700 : 400}>
            {l.id} {l.role === 'signal' ? 'signal' : l.role === 'ground' ? 'GND' : 'power'}
          </text>
          {l.role !== 'signal' && plane(i, l.role)}
        </g>
      ))}
      {/* signal traces */}
      <rect x={X0} y={ly(0) - CU} width={VIA - X0} height={CU + 1} fill={COPPER} stroke={SIG} strokeWidth="1" />
      <rect x={VIA} y={exitY - CU / 2} width={X1 - VIA} height={CU} fill={COPPER} stroke={SIG} strokeWidth="1" />
      {/* ground vias */}
      {GND.map((x, i) => (
        <g
          key={x}
          onClick={() => toggleGnd(i)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleGnd(i);
            }
          }}
          tabIndex={0}
          role="switch"
          aria-checked={gnd[i]}
          aria-label={`Ground via ${i === 0 ? 'left' : 'right'} of the signal via`}
          style={{ cursor: 'pointer' }}
        >
          <rect x={x - 20} y={TOP - 14} width="40" height={BOT - TOP + 28} fill="transparent" />
          {gnd[i] ? (
            <>
              <rect x={x - BARREL / 2} y={TOP - 2} width={BARREL} height={BOT - TOP + 4} fill={HOLE} />
              <rect x={x - BARREL / 2} y={TOP - 2} width="3" height={BOT - TOP + 4} fill={COPPER} />
              <rect x={x + BARREL / 2 - 3} y={TOP - 2} width="3" height={BOT - TOP + 4} fill={COPPER} />
              {[0, 5].map((k) => <rect key={k} x={x - 14} y={ly(k) - (k === 0 ? CU : 0)} width="28" height={CU} fill={COPPER} />)}
              <text x={x} y={BOT + 22} textAnchor="middle" fontSize="14" fontWeight="700" fill={ui.ink}>GND via</text>
            </>
          ) : (
            <>
              <rect x={x - BARREL / 2} y={TOP} width={BARREL} height={BOT - TOP} fill="none" stroke={ui.ink2} strokeDasharray="4 3" />
              <text x={x} y={BOT + 22} textAnchor="middle" fontSize="14" fill={ui.ink2}>+ add</text>
            </>
          )}
        </g>
      ))}
      {/* signal via barrel above the exit, the stub below, and the drilled-out part */}
      <rect x={VIA - BARREL / 2} y={TOP - 2} width={BARREL} height={exitY - TOP + 2} fill={HOLE} />
      <rect x={VIA - BARREL / 2} y={TOP - 2} width="3" height={exitY - TOP + 2} fill={COPPER} />
      <rect x={VIA + BARREL / 2 - 3} y={TOP - 2} width="3" height={exitY - TOP + 2} fill={COPPER} />
      <rect x={VIA - 15} y={ly(0) - CU} width="30" height={CU} fill={COPPER} />
      <rect x={VIA - 15} y={exitY - CU / 2} width="30" height={CU} fill={COPPER} />
      {st.remaining > 0 && (
        <g>
          <rect x={VIA - BARREL / 2} y={stubTop} width={BARREL} height={drillTop - stubTop} fill={HOLE} />
          <rect x={VIA - BARREL / 2} y={stubTop} width="3" height={drillTop - stubTop} fill={STUB} />
          <rect x={VIA + BARREL / 2 - 3} y={stubTop} width="3" height={drillTop - stubTop} fill={STUB} />
          <rect x={VIA - BARREL / 2 - 4} y={stubTop} width={BARREL + 8} height={drillTop - stubTop} fill={STUB} opacity="0.18" />
        </g>
      )}
      {st.drill > 0 ? (
        <rect x={VIA - 13} y={drillTop} width="26" height={BOT - drillTop + 2} fill={ui.stage} stroke={ui.ink2} strokeWidth="1" />
      ) : (
        <rect x={VIA - 15} y={BOT - CU} width="30" height={CU} fill={STUB} opacity="0.8" />
      )}
      {/* signal path */}
      <g stroke={SIG} strokeWidth="2.5" fill="none">
        <path d={`M${X0 + 10},${ly(0) - CU - 9}L${VIA - 26},${ly(0) - CU - 9}`} />
        <Arrow x={VIA - 26} y={ly(0) - CU - 9} dir="right" color={SIG} />
        <path d={`M${VIA + 26},${exitY - 9}L${X1 - 14},${exitY - 9}`} />
        <Arrow x={X1 - 14} y={exitY - 9} dir="right" color={SIG} />
      </g>
      <text x={X0 + 10} y={ly(0) - CU - 16} fontSize="14" fontWeight="700" fill={SIG}>signal in</text>
      <text x={X1 - 4} y={exitY - 16} textAnchor="end" fontSize="14" fontWeight="700" fill={SIG}>out on L3</text>
      {/* return current */}
      <g stroke={RET} strokeWidth="2" fill="none" strokeDasharray="6 4">
        <path d={`M${X1 - 10},${ly(3) - 8}L${climb === null ? X0 + 6 : climb + 12},${ly(3) - 8}`} />
        {climb !== null && <path d={`M${climb + 12},${ly(3) - 8}L${climb + 12},${ly(1) - 8}L${X0 + 6},${ly(1) - 8}`} />}
        {climb === null && <path d={`M${VIA - 26},${ly(1) - 8}L${X0 + 6},${ly(1) - 8}`} />}
      </g>
      <Arrow x={X0 + 6} y={ly(1) - 8} dir="left" color={RET} />
      {climb === null && <Arrow x={X0 + 6} y={ly(3) - 8} dir="left" color={RET} />}
      {climb !== null && <Arrow x={climb + 12} y={(ly(1) + ly(3)) / 2} dir="up" color={RET} />}
      <text x={X1 - 4} y={ly(3) + 20} textAnchor="end" fontSize="14" fill={RET} fontWeight="700">return</text>
      {climb === null && (
        <text x={X0 + 6} y={(ly(1) + ly(3)) / 2 + 4} fontSize="14" fill={ui.bad} fontWeight="700">to a ground via far away</text>
      )}
      {/* stub label */}
      {st.remaining > 0.001 && (
        <g>
          <line x1={VIA - 14} x2={VIA - 24} y1={(stubTop + drillTop) / 2} y2={(stubTop + drillTop) / 2} stroke={STUB} />
          <text x={VIA - 27} y={(stubTop + drillTop) / 2 - 3} textAnchor="end" fontSize="14" fontWeight="800" fill={STUB}>stub</text>
          <text x={VIA - 27} y={(stubTop + drillTop) / 2 + 13} textAnchor="end" fontSize="13" fontWeight="800" fill={STUB}>{st.remaining.toFixed(2)} mm</text>
        </g>
      )}
      <DragHandle
        svgRef={svgRef}
        x={VIA}
        y={drillTop}
        axis="y"
        label="Back-drill depth"
        valueText={`Drilled ${st.drill.toFixed(2)} millimetres, stub ${st.remaining.toFixed(2)} millimetres`}
        onDrag={(p) => setDrill((BOT - p.y) / K)}
        onStep={(dir, big) => setDrill(Math.min(st.maxDrill, Math.max(0, st.drill + dir * (big ? 0.2 : 0.04))))}
      >
        <path d="M-9,4 L0,-8 L9,4 L9,26 L-9,26 Z" fill={ui.accent} stroke="#fff" strokeWidth="1.5" className="fk-drag__halo" />
        <path d="M-9,10 L9,4 M-9,17 L9,11 M-9,24 L9,18" stroke="#fff" strokeWidth="1.2" />
      </DragHandle>
      <text x={VIA} y={XH - 10} textAnchor="middle" fontSize="14" fontWeight="700" fill={ui.accent}>
        {st.drill > 0 ? 'back-drill' : 'drag the drill up'}
      </text>
    </svg>
  );
}

function TopView({ traceY, setTraceY, svgRef }) {
  const det = slotDetour(traceY, SLOT);
  const X = (mm) => TX + mm * S;
  const Y = (mm) => TY + mm * S;
  const off = 5; // draw the return just beside the trace so both are visible
  const retPath = det.crosses
    ? `M${X(PLANE.w) - 4},${Y(traceY) + off}L${X(SLOT.x1) + 4},${Y(traceY) + off}L${X(SLOT.x1) + 4},${Y(det.endY) + (det.endY === SLOT.y0 ? -5 : 5)}L${X(SLOT.x0) - 4},${Y(det.endY) + (det.endY === SLOT.y0 ? -5 : 5)}L${X(SLOT.x0) - 4},${Y(traceY) + off}L${X(0) + 6},${Y(traceY) + off}`
    : `M${X(PLANE.w) - 4},${Y(traceY) + off}L${X(0) + 6},${Y(traceY) + off}`;

  return (
    <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${TX * 2 + PLANE.w * S} ${XH}`} role="group" aria-label="Top view of a clock trace over a ground plane with a slot">
      <text x="10" y="22" fontSize="16" fontWeight="800" fill={ui.ink}>Top view: a gap in the plane</text>
      <rect x={X(0)} y={Y(0)} width={PLANE.w * S} height={PLANE.h * S} fill={COPPER} opacity="0.55" />
      <rect x={X(SLOT.x0)} y={Y(SLOT.y0)} width={(SLOT.x1 - SLOT.x0) * S} height={(SLOT.y1 - SLOT.y0) * S} fill={DIEL} />
      <text x={X(SLOT.x1) + 14} y={Y(SLOT.y1) - 20} fontSize="12" fill={ui.ink}>slot in the</text>
      <text x={X(SLOT.x1) + 14} y={Y(SLOT.y1) - 6} fontSize="12" fill={ui.ink}>ground plane</text>
      {det.crosses && (
        <rect
          x={X(SLOT.x0) - 4}
          y={Math.min(Y(det.endY), Y(traceY))}
          width={(SLOT.x1 - SLOT.x0) * S + 8}
          height={Math.abs(Y(det.endY) - Y(traceY))}
          fill={ui.bad}
          opacity="0.18"
        />
      )}
      <path d={retPath} fill="none" stroke={RET} strokeWidth="2" strokeDasharray="6 4" />
      <Arrow x={X(0) + 6} y={Y(traceY) + off} dir="left" color={RET} />
      <rect x={X(0)} y={Y(traceY) - 3} width={PLANE.w * S} height="6" fill={COPPER} stroke={SIG} strokeWidth="1" />
      <Arrow x={X(PLANE.w) - 6} y={Y(traceY) - 10} dir="right" color={SIG} />
      <text x={X(PLANE.w) - 4} y={Y(traceY) - 16} textAnchor="end" fontSize="12" fontWeight="700" fill={SIG}>clock</text>
      <DragHandle
        svgRef={svgRef}
        x={X(5)}
        y={Y(traceY)}
        axis="y"
        label="Clock trace position"
        valueText={det.crosses ? `Crosses the slot; return detours ${det.extra.toFixed(0)} millimetres` : 'Clear of the slot; return runs right under the trace'}
        onDrag={(p) => setTraceY(Math.min(PLANE.h - 1, Math.max(1, (p.y - TY) / S)))}
        onStep={(dir, big) => setTraceY(Math.min(PLANE.h - 1, Math.max(1, traceY - dir * (big ? 4 : 1))))}
      />
      <text x={X(0)} y={Y(PLANE.h) + 22} fontSize="12" fill={RET} fontWeight="700">
        {det.crosses ? 'return current goes round the slot' : 'return current flows right under the trace'}
      </text>
    </svg>
  );
}

export default function ViaStubReturnPath() {
  const [drill, setDrillRaw] = useState(0);
  const [gnd, setGnd] = useState([true, true]);
  const [traceY, setTraceY] = useState(3);
  const xsRef = useRef(null);
  const tvRef = useRef(null);
  const st = stub(EXIT, drill);
  const setDrill = (d) => setDrillRaw(Math.min(st.maxDrill, Math.max(0, d)));
  const det = slotDetour(traceY, SLOT);
  const nG = gnd.filter(Boolean).length;

  return (
    <FigureFrame
      title="Via stubs and return paths"
      kind="interactive"
      hint="Drag the drill up under the via to cut away the stub, click the ground vias to remove them, then drag the clock trace across the slot."
      caption="A via that only needs to reach layer 3 still drags its unused barrel along as a stub; back-drilling removes most of it. The return current follows the signal: give it a ground via next to the signal via and an unbroken plane under the trace, or its loop grows."
      illustrative="a 1.6 mm, 6-layer board with evenly spaced layers (signal, ground, signal, ground, power, signal) and a 2 × 24 mm slot in a 40 mm plane; thicknesses and spacings are exaggerated so every part can be seen."
      description={`Cross-section of a 6-layer board. A signal arrives on layer 1, goes down a plated via and leaves on layer 3. The barrel below layer 3 is a stub ${st.remaining.toFixed(2)} mm long${st.drill > 0 ? ` after back-drilling ${st.drill.toFixed(2)} mm from the bottom` : ', with no back-drill'}; it would be ${st.full.toFixed(2)} mm without back-drilling. ${nG} ground via${nG === 1 ? '' : 's'} beside the signal via ${nG ? 'let the return current step from layer 4 to layer 2 right next to it' : 'are missing, so the return current must find a ground via far away and its loop grows'}. Top view: a clock trace over a ground plane with a slot. ${det.crosses ? `The trace crosses the slot and its return current detours ${det.extra.toFixed(0)} mm round the slot end, enclosing ${det.area.toFixed(0)} mm².` : 'The trace misses the slot and its return current runs straight under it.'}`}
      controls={
        <>
          <Readout label="Via stub" value={`${st.remaining.toFixed(2)} mm`} tone={st.remaining > 0.5 ? 'bad' : st.remaining <= 0.11 ? 'good' : undefined} />
          <Readout label="Ground vias beside it" value={`${nG} of 2`} tone={nG ? 'good' : 'bad'} />
          <Readout label="Clock return detour" value={det.crosses ? `+${det.extra.toFixed(0)} mm` : 'none'} tone={det.crosses ? 'bad' : 'good'} />
          <Readout label="Extra loop area" value={det.crosses ? `${det.area.toFixed(0)} mm²` : '0 mm²'} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, flexBasis: '100%' }}>
            <Button onClick={() => setDrill(drill > 0 ? 0 : st.maxDrill)}>{drill > 0 ? 'Undo back-drill' : 'Back-drill the stub'}</Button>
            <Button onClick={() => setGnd(nG ? [false, false] : [true, true])}>{nG ? 'Remove ground vias' : 'Add ground vias'}</Button>
            <Button onClick={() => setTraceY(det.crosses ? 3 : 18)}>{det.crosses ? 'Route clear of the slot' : 'Route across the slot'}</Button>
          </div>
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '8px 8px 0' }}>
        <div style={{ flex: '3 1 330px', minWidth: 0 }}>
          <CrossSection drill={drill} setDrill={setDrill} gnd={gnd} toggleGnd={(i) => setGnd((g) => g.map((v, k) => (k === i ? !v : v)))} svgRef={xsRef} />
        </div>
        <div style={{ flex: '2 1 240px', minWidth: 0 }}>
          <TopView traceY={traceY} setTraceY={setTraceY} svgRef={tvRef} />
        </div>
      </div>
    </FigureFrame>
  );
}
