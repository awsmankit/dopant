import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, materials } from '../kit/theme.js';
import { ScopeScreen, Trace, Bracket, Label } from '../signals/Scope.jsx';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { scopeLayout, clamp } from '../signals/scopeModel.js';
import { PROBE, leadInductance, ringFrequency, probeResponse, peakOf } from './scopeLessonsModel.js';

// A 10× probe on a test point, with its ground clip on a ground strip. The learner drags the clip to
// make the ground lead longer or shorter; the scope beside it shows the same clean 1 ns edge ringing
// at the resonance of the lead's inductance and the tip's capacitance.

const MIN_IN = 1;
const MAX_IN = 6;
const ns = (t) => `${(t * 1e9).toFixed(1)} ns`;

function localPeaks(pts, above) {
  const out = [];
  for (let i = 1; i < pts.length - 1; i++) {
    if (pts[i][1] > above && pts[i][1] >= pts[i - 1][1] && pts[i][1] > pts[i + 1][1]) out.push(pts[i]);
  }
  return out;
}

export default function ProbeGroundLead() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [inches, setInches] = useState(6);

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  // drawing of the probe and board
  const D = narrow ? { x: 20, w: 380, boardY: 222 } : { x: 14, w: 300, boardY: 300 };
  const px = D.x + 60; // test point
  const k = narrow ? 50 : 36; // drawn px per inch of lead
  const gx = px + 30 + (inches - MIN_IN) * k;
  const collar = { x: px + 12, y: D.boardY - 62 };
  const L = scopeLayout(
    narrow
      ? { x: 34, y: D.boardY + 92, w: 370, h: 250, divX: 10, divY: 8, tDiv: 5e-9, vDiv: 1, vMid: 2.5 }
      : { x: 350, y: 26, w: 410, h: 320, divX: 10, divY: 8, tDiv: 5e-9, vDiv: 1, vMid: 2.5 },
  );
  const H = narrow ? L.y + L.h + 30 : L.y + L.h + 34;

  const Lh = leadInductance(inches);
  const f = ringFrequency(Lh, PROBE.tipC);
  const pts = useMemo(() => probeResponse(inches), [inches]);
  const peak = peakOf(pts);
  const pk = localPeaks(pts, PROBE.v + 0.05);
  const ideal = [[0, 0], [5e-9, 0], [5e-9 + PROBE.rise / 0.8, PROBE.v], [50e-9, PROBE.v]];
  const overshoot = ((peak - PROBE.v) / PROBE.v) * 100;

  const loop = 10 + inches * (narrow ? 9 : 11);
  const lead = `M${collar.x},${collar.y} C${collar.x + 24 + inches * 4},${collar.y - loop} ${gx + 14},${D.boardY - 30 - loop * 0.7} ${gx},${D.boardY - 16}`;
  const set = (v) => setInches(clamp(Math.round(v * 2) / 2, MIN_IN, MAX_IN));

  return (
    <FigureFrame
      title="A long ground lead makes a clean edge ring"
      kind="interactive"
      hint="Drag the ground clip along the board, closer to the probe tip and further away."
      caption="The ground lead is an inductor and the probe tip is a capacitor, so together they ring when a fast edge hits them. The signal is the same clean edge every time; only the lead changes. A short lead rings faster and dies out sooner."
      illustrative={`25 nH per inch of lead (Keysight's figure for extension wires), the chapter's assumed 10 pF tip and a 50 Ω source to damp it. Real probes differ, but the trend is the same.`}
      description={`A ${inches} inch ground lead of about ${Math.round(Lh * 1e9)} nH with a 10 pF tip resonates at ${Math.round(f / 1e6)} MHz. A 0 to 3.3 V edge with a 1 ns rise time is displayed with a peak of ${peak.toFixed(2)} V, ${overshoot.toFixed(0)} % overshoot, before settling.`}
      controls={
        <>
          <Readout label="Ground lead" value={`${inches} in ≈ ${Math.round(Lh * 1e9)} nH`} />
          <Readout label="Rings at" value={`${Math.round(f / 1e6)} MHz`} />
          <Readout label="Peak shown" value={`${peak.toFixed(2)} V`} tone={overshoot > 25 ? 'bad' : 'good'} />
          <Button onClick={() => setInches(6)}>6 inch clip</Button>
          <Button onClick={() => setInches(1)}>1 inch spring</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Probe with a ground lead, and the scope trace it produces">
        {/* board */}
        <rect x={D.x} y={D.boardY} width={D.w} height={24} rx="3" fill={materials.solderMask.color} />
        <rect x={px - 8} y={D.boardY - 3} width="16" height="6" rx="1.5" fill={materials.gold.color} />
        <rect x={px + 22} y={D.boardY - 3} width={D.x + D.w - px - 30} height="6" rx="1.5" fill={materials.copper.color} />
        <text x={px} y={D.boardY + 42} textAnchor="middle" fontSize={fs - 1} fill={ui.ink}>test point</text>
        <text x={D.x + D.w - 6} y={D.boardY + 42} textAnchor="end" fontSize={fs - 1} fill={ui.ink}>ground</text>
        {/* probe */}
        <line x1={px} x2={px} y1={D.boardY - 2} y2={D.boardY - 40} stroke={ui.ink} strokeWidth="2.5" />
        <rect x={px - 8} y={collar.y - 6} width="16" height="24" rx="3" fill={materials.aluminium.color} stroke={ui.ink} />
        <rect x={px - 13} y={collar.y - 116} width="26" height="110" rx="8" fill="#3a3a3e" />
        <line x1={px} x2={px} y1={collar.y - 116} y2={collar.y - 150} stroke="#3a3a3e" strokeWidth="6" />
        <text x={px - 20} y={collar.y - 60} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>10× probe</text>
        <text x={px - 20} y={D.boardY - 14} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>tip 10 pF</text>
        {/* ground lead */}
        <path d={lead} fill="none" stroke="#1d1d1f" strokeWidth="3" strokeLinecap="round" />
        <Label x={Math.max(collar.x + 26, (collar.x + gx) / 2 - 44)} y={Math.min(collar.y, D.boardY - 30) - loop * 0.8 - 10} fs={fs} color={ui.accent} weight={800} halo={ui.paper}>
          {`${inches} in ≈ ${Math.round(Lh * 1e9)} nH`}
        </Label>
        <DragHandle
          svgRef={svgRef}
          x={gx}
          y={D.boardY - 10}
          axis="x"
          label="Ground clip position (lead length)"
          valueText={`${inches} inch lead, ${Math.round(Lh * 1e9)} nanohenries`}
          onDrag={({ x }) => set(MIN_IN + (x - px - 30) / k)}
          onStep={(dir, big) => set(inches + dir * (big ? 1 : 0.5))}
        >
          <circle r="16" fill={ui.accent} opacity="0.2" className="fk-drag__halo" />
          <path d="M-7,-10 L7,-10 L5,8 L-5,8 Z" fill={ui.accent} stroke="#fff" strokeWidth="1.5" />
        </DragHandle>

        {/* scope */}
        <ScopeScreen L={L} fs={fs} zeros={[{ v: 0, label: '0' }]} settings={['1 V/div', '5 ns/div']}>
          <Trace L={L} points={ideal} color={ui.ink2} width={1.6} dash="6 4" />
          <Trace L={L} points={pts} color={ui.blue} width={2.4} />
          {pk.length >= 2 && (
            <>
              <Bracket x1={L.tx(pk[0][0])} x2={L.tx(pk[1][0])} y={L.vy(pk[0][1]) - 10} color={ui.accent} fs={fs} tick={4} />
              <Label x={L.tx(pk[1][0]) + 8} y={L.vy(pk[0][1]) - 6} fs={fs} color={ui.accent} weight={700}>{`one ring ${ns(pk[1][0] - pk[0][0])}`}</Label>
            </>
          )}
          <Label x={L.tx(30e-9)} y={L.vy(PROBE.v) + 20} fs={fs - 1} color={ui.ink2}>dashed: the real edge</Label>
        </ScopeScreen>
      </svg>
    </FigureFrame>
  );
}
