import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { ScopeScreen, Trace, Bracket, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { scopeLayout, sample, clamp, perDiv } from './scopeModel.js';
import { SCOPES_MHZ, V_HIGH, scopeRise, displayedRise, errorPercent, edgeAt, crossings1090 } from './bandwidthModel.js';

const T50 = 5e-9;
const COLORS = [ui.bad, ui.blue, ui.ok];
const ns = (t) => `${(t * 1e9).toFixed(2)} ns`;

export default function ScopeBandwidthEdge() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [tr, setTr] = useState(2e-9);

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const L = scopeLayout({ x: narrow ? 34 : 50, y: 18, w: narrow ? 376 : 560, h: narrow ? 220 : 280, divX: 12, divY: 8, tDiv: 1e-9, vDiv: 0.5, vMid: 1.65 });
  const strip = { y: L.y + L.h + 58, row: narrow ? 28 : 28 };
  const H = strip.y + 4 * strip.row + 8;
  const sideX = L.x + L.w + 30;

  const rows = [
    { name: 'true edge', rise: tr, color: ui.ink },
    ...SCOPES_MHZ.map((mhz, i) => ({ name: `${mhz} MHz scope`, rise: displayedRise(tr, mhz * 1e6), color: COLORS[i], mhz })),
  ];
  const curves = rows.map((r) => sample((t) => edgeAt(t, r.rise, T50), L.t0, L.t1, 300));

  return (
    <FigureFrame
      title="A slow scope makes a fast edge look slow"
      kind="interactive"
      hint="Drag the black edge to make the real signal faster or slower, and compare what each scope shows."
      caption="Every scope adds its own rise time, about 0.35 / bandwidth, and the two combine like the sides of a right triangle. A 100 MHz scope shows a 2 ns edge as 4.03 ns; make the edge faster and it keeps showing roughly its own 3.5 ns. Only the 875 MHz scope (5 times faster than the edge) reads within 2 %."
      description={`A 0 to 3.3 V edge with a true 10 to 90 % rise time of ${ns(tr)}, on a 0 to 12 ns axis. Displayed rise times: ${rows.slice(1).map((r) => `${r.name} ${ns(r.rise)} (${errorPercent(tr, r.mhz * 1e6) >= 0 ? '+' : ''}${errorPercent(tr, r.mhz * 1e6).toFixed(0)} %)`).join(', ')}. Scope rise times are 3.5, 1.0 and 0.4 ns.`}
      controls={
        <>
          <Button onClick={() => setTr(2e-9)}>Chapter's 2 ns edge</Button>
          <Readout label="True rise time" value={ns(tr)} />
          {rows.slice(1).map((r) => {
            const e = errorPercent(tr, r.mhz * 1e6);
            return <Readout key={r.mhz} label={`${r.mhz} MHz shows`} value={`${ns(r.rise)}  +${e.toFixed(0)} %`} tone={e <= 2.5 ? 'good' : e > 20 ? 'bad' : undefined} />;
          })}
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Edge as seen through scopes of different bandwidth">
        <ScopeScreen L={L} fs={fs} zeros={[{ v: 0, label: '0' }]} settings={narrow ? [] : [perDiv(L.vDiv, 'V'), perDiv(L.tDiv, 's')]}>
          {[0.1, 0.9].map((k) => (
            <g key={k}>
              <line x1={L.x} x2={L.x + L.w} y1={L.vy(k * V_HIGH)} y2={L.vy(k * V_HIGH)} stroke={ui.ink2} strokeDasharray="6 4" />
              <Label x={L.x + L.w - 4} y={L.vy(k * V_HIGH) - 5} fs={fs - 1} color={ui.ink2} anchor="end">{`${k * 100} % (${(k * V_HIGH).toFixed(2)} V)`}</Label>
            </g>
          ))}
          {curves.slice(1).map((pts, i) => (
            <Trace key={i} L={L} points={pts} color={COLORS[i]} width={2.2} />
          ))}
          <Trace L={L} points={curves[0]} color={ui.ink} width={2.6} dash="7 4" />
        </ScopeScreen>
        <DragHandle
          svgRef={svgRef}
          x={L.tx(crossings1090(tr, T50)[1])}
          y={L.vy(0.9 * V_HIGH)}
          axis="x"
          label="True edge rise time"
          valueText={`${(tr * 1e9).toFixed(2)} nanoseconds`}
          onDrag={(p) => setTr(clamp(2 * (L.tx.invert(p.x) - T50), 0.3e-9, 6e-9))}
          onStep={(dir, big) => setTr(clamp(tr + dir * (big ? 1e-9 : 0.1e-9), 0.3e-9, 6e-9))}
        />
        {/* measurement strip: each edge's 10-90 % span on the same time axis */}
        <text x={L.x} y={strip.y - 14} fontSize={fs} fontWeight="700" fill={ui.ink}>10–90 % rise time, as each one would measure it</text>
        {rows.map((r, i) => {
          const [a, b] = crossings1090(r.rise, T50);
          const yy = strip.y + i * strip.row + 8;
          return (
            <g key={r.name}>
              <Bracket x1={L.tx(a)} x2={L.tx(b)} y={yy} color={r.color} fs={fs - 1} tick={4} />
              <Label x={L.tx(b) + 8} y={yy + 4} fs={fs - 1} color={r.color} halo={ui.paper}>{`${ns(r.rise)}`}</Label>
              <Label x={L.tx(a) - 8} y={yy + 4} fs={fs - 1} color={r.color} anchor="end" halo={ui.paper}>{r.name}</Label>
            </g>
          );
        })}
        {!narrow && (
          <g transform={`translate(${sideX} ${L.y + 6})`} fontSize={fs}>
            <text y="0" fontWeight="700" fill={ui.ink}>Scope rise time</text>
            <text y="18" fill={ui.ink2}>≈ 0.35 / bandwidth</text>
            {SCOPES_MHZ.map((mhz, i) => (
              <g key={mhz} transform={`translate(0 ${48 + i * 22})`}>
                <line x1="0" x2="18" y1="-4" y2="-4" stroke={COLORS[i]} strokeWidth="3" />
                <text x="26" y="0" fill={ui.ink}>{`${mhz} MHz → ${(scopeRise(mhz * 1e6) * 1e9).toFixed(1)} ns`}</text>
              </g>
            ))}
            <line x1="0" x2="18" y1={48 + 3 * 22 - 4} y2={48 + 3 * 22 - 4} stroke={ui.ink} strokeWidth="2.5" strokeDasharray="5 3" />
            <text x="26" y={48 + 3 * 22} fill={ui.ink}>the real signal</text>
            <text y={48 + 5 * 22} fontWeight="700" fill={ui.ink}>What you see</text>
            <text y={48 + 5 * 22 + 18} fill={ui.ink2}>√(true² + scope²)</text>
          </g>
        )}
      </svg>
    </FigureFrame>
  );
}
