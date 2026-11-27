import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10, decadeTicks, si } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { clamp } from './scopeModel.js';
import { TARGET, GROUPS, srf, pdnZ, sweep, boardLimit } from './pdnModel.js';

const N_MIN = 1;
const N_MAX = 2000;
const ohm = (z) => si(z, 'Ω', 3);
const hz = (f) => si(f, 'Hz', 3);
const COLORS = { bulk: ui.blue, mid: ui.accent };

export default function PdnImpedanceProfile() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [counts, setCounts] = useState(Object.fromEntries(GROUPS.map((g) => [g.key, g.n])));

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const P = { x: narrow ? 58 : 70, y: 20, w: narrow ? 350 : 690, h: narrow ? 280 : 330 };
  const H = P.y + P.h + 44;
  const fx = log10([1e3, 1e9], [P.x, P.x + P.w]);
  const zy = log10([1e-5, 10], [P.y + P.h, P.y]);
  const yc = (z) => clamp(zy(z), P.y, P.y + P.h);

  const pts = sweep(counts, 1e3, 1e9, 500);
  const d = pts.map(([f, z], i) => `${i ? 'L' : 'M'}${fx(f).toFixed(1)},${yc(z).toFixed(1)}`).join('');
  const limit = boardLimit(pts);
  // stretches below the target
  const below = [];
  pts.forEach(([f, z]) => {
    const ok = z <= TARGET;
    const last = below[below.length - 1];
    if (ok && (!last || last.closed)) below.push({ f0: f, f1: f, closed: false });
    else if (ok) last.f1 = f;
    else if (last && !last.closed) last.closed = true;
  });
  const worst = Math.max(...pts.filter(([f]) => f < (limit ?? 1e9)).map((p) => p[1]));
  const setN = (key, n) => setCounts((c) => ({ ...c, [key]: Math.round(clamp(n, N_MIN, N_MAX)) }));

  return (
    <FigureFrame
      title="The PDN impedance, and where board capacitors run out"
      kind="interactive"
      hint="Drag each dip down to add more capacitors of that value, and try to keep the curve under the 91 µΩ target."
      caption="Each group of capacitors pulls the impedance down near its own resonance (1.6 MHz for 10 µF, 15.9 MHz for 100 nF, both with 1 nH). Between them, where one group has turned inductive and the next is still capacitive, they resonate against each other and make a peak. Above some tens of MHz the mounting inductance wins whatever you add: that band must be covered on the package and the die."
      illustrative="the regulator is a 40 µΩ resistance with 0.4 nH of loop inductance; capacitor ESRs (3 mΩ and 15 mΩ) are typical values; planes, vias and the package are left out."
      description={`Log-log plot of PDN impedance from 1 kHz to 1 GHz with a 91 µΩ target. ${GROUPS.map((g) => `${counts[g.key]} × ${g.name}`).join(' and ')}. Worst impedance below the board's limit: ${ohm(worst)}. The curve stays above the target from ${limit ? hz(limit) : 'the start'} upward, rising as 2πfL.`}
      controls={
        <>
          <Button onClick={() => setCounts(Object.fromEntries(GROUPS.map((g) => [g.key, g.n])))}>Reset</Button>
          {GROUPS.map((g) => (
            <Readout key={g.key} label={`${g.name} capacitors`} value={`${counts[g.key]}`} />
          ))}
          <Readout label="Worst peak in the board's band" value={ohm(worst)} tone={worst <= TARGET ? 'good' : 'bad'} />
          <Readout label="Board covers up to" value={limit ? hz(limit) : '—'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="PDN impedance against frequency">
        {decadeTicks(1e3, 1e9).map((f) => (
          <g key={f}>
            <line x1={fx(f)} x2={fx(f)} y1={P.y} y2={P.y + P.h} stroke={ui.grid} />
            <text x={fx(f)} y={P.y + P.h + 16} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{hz(f)}</text>
          </g>
        ))}
        {decadeTicks(1e-5, 10).map((z) => (
          <g key={z}>
            <line x1={P.x} x2={P.x + P.w} y1={zy(z)} y2={zy(z)} stroke={ui.grid} />
            <text x={P.x - 6} y={zy(z) + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>{ohm(z)}</text>
          </g>
        ))}
        <rect x={P.x} y={P.y} width={P.w} height={P.h} fill="none" stroke={ui.ink} />
        {below.map((b) => (
          <rect key={b.f0} x={fx(b.f0)} y={zy(TARGET)} width={Math.max(1, fx(b.f1) - fx(b.f0))} height={P.y + P.h - zy(TARGET)} fill={ui.ok} opacity="0.16" />
        ))}
        {limit && (
          <g>
            <rect x={fx(limit)} y={P.y} width={P.x + P.w - fx(limit)} height={zy(TARGET) - P.y} fill={ui.bad} opacity="0.08" />
            <foreignObject x={Math.min(fx(limit) + 6, P.x + P.w - 150)} y={P.y + 6} width="148" height="50">
              <p style={{ margin: 0, fontSize: fs - 1, lineHeight: 1.25, color: ui.bad, fontWeight: 700 }}>package and die decoupling must cover this</p>
            </foreignObject>
          </g>
        )}
        <line x1={P.x} x2={P.x + P.w} y1={zy(TARGET)} y2={zy(TARGET)} stroke={ui.ok} strokeWidth="2" strokeDasharray="7 4" />
        <Label x={P.x + 6} y={zy(TARGET) - 6} fs={fs - 1} color={ui.ok} weight={800} halo={ui.paper}>target 91 µΩ</Label>
        <path d={d} fill="none" stroke={ui.ink} strokeWidth="2.6" />
        <text x={P.x + P.w} y={P.y + P.h + 34} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>frequency</text>
        {GROUPS.map((g) => {
          const f = srf(g.c);
          const z = pdnZ(f, counts);
          return (
            <g key={g.key}>
              <Label x={fx(f)} y={yc(z) + 26} fs={fs - 1} color={COLORS[g.key]} anchor="middle" weight={800} halo={ui.paper}>{narrow ? `${counts[g.key]}×` : `${counts[g.key]} × ${g.name}`}</Label>
              <DragHandle
                svgRef={svgRef}
                x={fx(f)}
                y={yc(z)}
                axis="y"
                label={`Number of ${g.name} capacitors`}
                valueText={`${counts[g.key]} capacitors, ${ohm(z)} at ${hz(f)}`}
                onDrag={(p) => setN(g.key, counts[g.key] * (z / zy.invert(p.y)))}
                onStep={(dir, big) => setN(g.key, counts[g.key] * (dir > 0 ? (big ? 2 : 1.25) : big ? 0.5 : 0.8))}
              >
                <circle r="12" fill={COLORS[g.key]} opacity="0.22" className="fk-drag__halo" />
                <circle r="7" fill={COLORS[g.key]} stroke="#fff" strokeWidth="2" />
              </DragHandle>
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
