import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { ScopeScreen, Trace, Label } from './Scope.jsx';
import { useContainerWidth } from './useContainerWidth.js';
import { scopeLayout, clamp } from './scopeModel.js';
import { V_SRC, Z0, launched, rhoSource, waves, receiverSteps, receiverAt } from './bounceModel.js';

const RS_MIN = 5;
const RS_MAX = 150;
const N_WAVES = 10;
const SNAPS = [20, 50, 100];

function stepPoints(rs, tEnd) {
  const pts = [[0, 0]];
  let v = 0;
  for (const s of receiverSteps(rs, 8)) {
    if (s.t > tEnd) break;
    pts.push([s.t, v], [s.t, s.v]);
    v = s.v;
  }
  pts.push([tEnd, v]);
  return pts;
}

export default function BounceDiagramLattice() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 600;
  const [rs, setRs] = useState(20);

  const W = narrow ? 420 : 780;
  const fs = narrow ? 13 : 12;
  const xs = narrow ? 130 : 150; // source end of the line
  const xr = narrow ? 330 : 450; // receiver end
  const sy = 40; // schematic row
  const track = { x0: narrow ? 40 : 40, x1: narrow ? 300 : 300, y: 96 };
  const rx = linear([RS_MIN, RS_MAX], [track.x0, track.x1]);
  const ly = linear([0, N_WAVES], [150, narrow ? 390 : 400]);
  const L = narrow
    ? scopeLayout({ x: 40, y: 450, w: 360, h: 180, divX: 10, divY: 6, tDiv: 1, vDiv: 1, vMid: 2.5 })
    : scopeLayout({ x: 562, y: 150, w: 196, h: 250, divX: 10, divY: 6, tDiv: 1, vDiv: 1, vMid: 2.5 });
  const H = L.y + L.h + 40;

  const w = waves(rs, N_WAVES);
  const steps = receiverSteps(rs, 5);
  const rho = rhoSource(rs);
  const peak = Math.max(...steps.map((s) => s.v));
  const v3 = (x) => `${x >= 0 ? '' : '−'}${Math.abs(x).toFixed(3)} V`;

  const setSnapped = (v) => {
    const s = SNAPS.find((p) => Math.abs(p - v) < 3);
    setRs(s ?? Math.round(v));
  };

  return (
    <FigureFrame
      title="Reflections bounce until they die out"
      kind="interactive"
      hint="Drag the source resistance along its scale and watch the bounces and the receiver's voltage change."
      caption="A 3.3 V driver sends a wave into a 50 Ω line; the open receiver reflects all of it, doubling the voltage there, and the source reflects part of it back. With 20 Ω the receiver overshoots to 4.714 V and rings. Make the source 50 Ω, equal to the line, and the first reflection is absorbed: one clean step to 3.3 V."
      description={`Lattice diagram: source resistance ${rs} Ω, line 50 Ω with one-way delay T, open receiver. Launched wave ${v3(launched(rs))}, source reflection coefficient ${rho.toFixed(3)}, receiver reflection +1. Receiver voltage at T, 3T, 5T, 7T, 9T: ${steps.map((s) => s.v.toFixed(3)).join(', ')} V, settling at 3.3 V.`}
      controls={
        <>
          {SNAPS.map((r) => (
            <Button key={r} onClick={() => setRs(r)} primary={rs === r}>{`Rs = ${r} Ω`}</Button>
          ))}
          <Readout label="Launched wave" value={`3.3 × 50 / (${rs} + 50) = ${launched(rs).toFixed(3)} V`} />
          <Readout label="Source reflection ρs" value={rho.toFixed(3)} tone={Math.abs(rho) < 0.01 ? 'good' : undefined} />
          <Readout label="Receiver peak" value={`${peak.toFixed(3)} V`} tone={peak > V_SRC + 0.01 ? 'bad' : 'good'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Bounce diagram and receiver voltage">
        {/* schematic: step source, Rs, line, open receiver */}
        <circle cx={22} cy={sy + 14} r="13" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.5" />
        <path d={`M14,${sy + 19} h5 v-10 h8`} fill="none" stroke={ui.ink} strokeWidth="1.5" />
        <text x={22} y={sy - 6} textAnchor="middle" fontSize={fs - 1} fill={ui.ink}>3.3 V</text>
        <line x1={22} x2={22} y1={sy + 27} y2={sy + 34} stroke={ui.ink} strokeWidth="1.5" />
        <path d={`M35,${sy + 14} H${xs - 86} l4,-7 l8,14 l8,-14 l8,14 l8,-14 l8,14 l4,-7 H${xs}`} fill="none" stroke={ui.accent} strokeWidth="2.2" />
        <text x={xs - 54} y={sy - 4} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.accent}>{`Rs = ${rs} Ω`}</text>
        <line x1={xs} x2={xr} y1={sy + 10} y2={sy + 10} stroke={ui.ink} strokeWidth="2" />
        <line x1={xs} x2={xr} y1={sy + 18} y2={sy + 18} stroke={ui.ink} strokeWidth="2" />
        <text x={(xs + xr) / 2} y={sy - 2} textAnchor="middle" fontSize={fs - 1} fill={ui.ink}>line: Z0 = 50 Ω, one-way delay T</text>
        <path d={`M${xr + 6},${sy + 2} L${xr + 6},${sy + 26} L${xr + 26},${sy + 14} Z`} fill="#fffaf0" stroke={ui.ink} strokeWidth="1.5" />
        <line x1={xr} x2={xr + 6} y1={sy + 14} y2={sy + 14} stroke={ui.ink} strokeWidth="1.5" />
        <text x={xr + 16} y={sy + 44} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>open receiver</text>

        {/* Rs scale */}
        <line x1={track.x0} x2={track.x1} y1={track.y} y2={track.y} stroke={ui.ink2} strokeWidth="3" strokeLinecap="round" />
        {SNAPS.map((r) => (
          <g key={r}>
            <line x1={rx(r)} x2={rx(r)} y1={track.y + 5} y2={track.y + 11} stroke={ui.ink2} />
            <text x={rx(r)} y={track.y + 24} textAnchor="middle" fontSize={fs - 1} fill={r === 50 ? ui.ok : ui.ink2} fontWeight={r === 50 ? 800 : 400}>{r === 50 ? '50 = Z0' : `${r} Ω`}</text>
          </g>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={rx(rs)}
          y={track.y}
          axis="x"
          label="Source resistance"
          valueText={`${rs} ohms`}
          onDrag={(p) => setSnapped(clamp(rx.invert(p.x), RS_MIN, RS_MAX))}
          onStep={(dir, big) => setRs(clamp(rs + dir * (big ? 10 : 1), RS_MIN, RS_MAX))}
        />

        {/* lattice */}
        <text x={xs} y={ly(0) - 12} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>source end</text>
        <text x={xr} y={ly(0) - 12} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>receiver end</text>
        <line x1={xs} x2={xs} y1={ly(0)} y2={ly(N_WAVES)} stroke={ui.ink} strokeWidth="1.5" />
        <line x1={xr} x2={xr} y1={ly(0)} y2={ly(N_WAVES)} stroke={ui.ink} strokeWidth="1.5" />
        {Array.from({ length: N_WAVES + 1 }, (_, k) => (
          <text key={k} x={xs - 8} y={ly(k) + 4} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>{k === 0 ? '0' : `${k}T`}</text>
        ))}
        <text x={xs - 30} y={ly(N_WAVES) + 20} fontSize={fs - 2} fill={ui.ink2}>time ↓</text>
        {w.map((wave) => {
          const xa = wave.forward ? xs : xr;
          const xb = wave.forward ? xr : xs;
          const tiny = Math.abs(wave.amp) < 0.005;
          const col = tiny ? ui.grid : wave.amp >= 0 ? ui.accent : ui.blue;
          const ya = ly(wave.t0);
          const yb = ly(wave.t1);
          const ang = Math.atan2(yb - ya, xb - xa);
          const head = `M${xb},${yb} L${xb - 9 * Math.cos(ang - 0.4)},${yb - 9 * Math.sin(ang - 0.4)} L${xb - 9 * Math.cos(ang + 0.4)},${yb - 9 * Math.sin(ang + 0.4)} Z`;
          const mx = xa + (xb - xa) * 0.5;
          const my = ya + (yb - ya) * 0.5;
          return (
            <g key={wave.k} opacity={tiny ? 0.5 : 1}>
              <line x1={xa} x2={xb} y1={ya} y2={yb} stroke={col} strokeWidth="1.8" />
              <path d={head} fill={col} />
              {!tiny && (
                <Label x={mx + (wave.forward ? 6 : -6)} y={my - 3} fs={fs - 1} color={col} anchor={wave.forward ? 'start' : 'end'} halo={ui.paper} weight={700}>
                  {v3(wave.amp)}
                </Label>
              )}
            </g>
          );
        })}
        {steps.map((s) => (
          <Label key={s.t} x={xr + 8} y={ly(s.t) + 4} fs={fs - 1} color={ui.ink} halo={ui.paper} weight={800}>{`= ${s.v.toFixed(3)} V`}</Label>
        ))}

        {/* receiver waveform */}
        <text x={L.x} y={L.y - 10} fontSize={fs} fontWeight="700" fill={ui.ink}>Receiver voltage</text>
        <ScopeScreen L={L} fs={fs} zeros={[{ v: 0, label: '0' }]} showCentre={false}>
          <line x1={L.x} x2={L.x + L.w} y1={L.vy(V_SRC)} y2={L.vy(V_SRC)} stroke={ui.ink2} strokeDasharray="5 4" />
          <Trace L={L} points={stepPoints(Z0, L.t1)} color={ui.ok} width={2} dash="6 4" />
          <Trace L={L} points={stepPoints(rs, L.t1)} color={ui.ink} width={2.6} />
        </ScopeScreen>
        <Label x={L.x + L.w - 4} y={L.vy(V_SRC) - 5} fs={fs - 1} color={ui.ink2} anchor="end">3.3 V</Label>
        <Label x={L.x + L.w - 4} y={L.vy(0.6)} fs={fs - 1} color={ui.ok} anchor="end">- - Rs = 50 Ω</Label>
        {[0, 2, 4, 6, 8, 10].map((t) => (
          <text key={t} x={L.tx(t)} y={L.y + L.h + 16} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>{t ? `${t}T` : '0'}</text>
        ))}
        {[0, 1, 2, 3, 4, 5].map((v) => (
          <text key={v} x={L.x + L.w + 4} y={L.vy(v) + 4} fontSize={fs - 2} fill={ui.ink2}>{v}</text>
        ))}
        <text x={L.x} y={L.y + L.h + 32} fontSize={fs - 2} fill={ui.ink2}>{`at T: ${receiverAt(rs, 1).toFixed(3)} V`}</text>
      </svg>
    </FigureFrame>
  );
}
