import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui, signal } from '../kit/theme.js';
import { SchematicSvg, Label, Wire } from '../electronics/schematic.jsx';
import { Clickable, ClickStyles } from './motorParts.jsx';
import { SIX_STEP, PHASE_DEG, bldcField, bldcFloating } from './motorsModel.js';

// Aha: an ESC is three switch pairs. Each step it connects one motor wire to the supply, one to ground
// and leaves the third off; six steps turn the field once, and the magnet rotor follows.

const W = 640;
const H = 360;
const CX = 470;
const CY = 180;
const RT = 125; // terminals
const ROWS = { A: 110, B: 180, C: 250 };
const COLOR = { high: signal.high, low: signal.low, float: '#a99d8c' };

const at = (deg, r) => [CX + r * Math.cos((deg * Math.PI) / 180), CY - r * Math.sin((deg * Math.PI) / 180)];

export default function BldcSixStep() {
  const svgRef = useRef(null);
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return undefined;
    const t = setInterval(() => setN((v) => v + 1), 800);
    return () => clearInterval(t);
  }, [playing]);

  const i = ((n % 6) + 6) % 6;
  const [hi, lo] = SIX_STEP[i];
  const fl = bldcFloating(i);
  const state = (p) => (p === hi ? 'high' : p === lo ? 'low' : 'float');
  const field = bldcField(i);
  const rotorDeg = 60 - 60 * n; // cumulative, so the rotor never spins back when the steps wrap
  const tA = at(PHASE_DEG.A, RT);
  const tB = at(PHASE_DEG.B, RT);
  const tC = at(PHASE_DEG.C, RT);
  const wirePts = {
    A: [[240, ROWS.A], [300, ROWS.A], [300, 36], [tA[0], 36], [tA[0], tA[1]]],
    B: [[240, ROWS.B], [320, ROWS.B], [320, tB[1]], [tB[0], tB[1]]],
    C: [[240, ROWS.C], [280, ROWS.C], [280, 336], [612, 336], [612, tC[1]], [tC[0], tC[1]]],
  };
  const amps = (p) => (p === hi ? 0.5 : p === lo ? -0.5 : 0);

  return (
    <FigureFrame
      title="An ESC switches three wires in six steps"
      hint="Click the ESC to move to the next step, or press Play."
      caption="Each step, the ESC connects one wire to the supply and one to ground and leaves the third off. The field turns 60° per step, six steps per turn, and the magnet follows it."
      illustrative="a motor with one pair of magnet poles, so one turn of the field is one turn of the shaft; real motors have more poles. The magnet is drawn lined up with the field; a real ESC switches ahead of the magnet so it is always being pulled on."
      description={`Step ${i + 1} of 6: current flows in on wire ${hi} and out on wire ${lo}; wire ${fl} is floating. The field points at ${field} degrees and the magnet follows it.`}
      controls={
        <>
          <Readout label="Step" value={`${i + 1} of 6`} />
          <Readout label="Current" value={`${hi} in, ${lo} out`} />
          <Readout label="Floating" value={fl} />
          <Button onClick={() => setN(n + 1)}>Next</Button>
          <Button onClick={() => setPlaying(!playing)} primary={!playing}>{playing ? 'Pause' : 'Play'}</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="An ESC driving a three-wire brushless motor">
        <ClickStyles />
        {/* the ESC */}
        <Clickable onClick={() => setN(n + 1)} label={`ESC, step ${i + 1} of 6: click for the next step`}>
          <rect x={20} y={56} width={220} height={248} rx="12" fill="#2f3542" />
          <rect x={16} y={52} width={228} height={256} rx="14" fill="none" stroke={ui.accent} strokeWidth="2" opacity="0" className="md-focus" />
          <text x={130} y={80} textAnchor="middle" fontSize="15" fontWeight="800" fill="#f3efe4">ESC</text>
          {['A', 'B', 'C'].map((p) => {
            const s = state(p);
            const y = ROWS[p];
            return (
              <g key={p}>
                <text x={36} y={y + 5} fontSize="15" fontWeight="800" fill="#f3efe4">{p}</text>
                {/* to + switch */}
                <rect x={60} y={y - 15} width={64} height={30} rx="6" fill={s === 'high' ? signal.high : '#4a5162'} />
                <text x={92} y={y + 5} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#ffffff">to +</text>
                <rect x={132} y={y - 15} width={64} height={30} rx="6" fill={s === 'low' ? signal.low : '#4a5162'} />
                <text x={164} y={y + 5} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#ffffff">to −</text>
                <text x={232} y={y - 20} textAnchor="end" fontSize="11" fill={s === 'float' ? '#cfc6b6' : '#f3efe4'}>{s === 'float' ? 'off' : 'on'}</text>
              </g>
            );
          })}
          <text x={130} y={292} textAnchor="middle" fontSize="11.5" fill="#cfc6b6">click for the next step</text>
        </Clickable>

        {['A', 'B', 'C'].map((p) => (
          <Wire key={p} pts={wirePts[p]} amps={amps(p)} color={COLOR[state(p)]} width={state(p) === 'float' ? 2 : 2.8} />
        ))}

        {/* motor: stator ring, three coils joined in the middle, magnet rotor */}
        <circle cx={CX} cy={CY} r={RT - 14} fill="#f3efe4" stroke={ui.ink2} strokeWidth="3" />
        {['A', 'B', 'C'].map((p) => {
          const d = PHASE_DEG[p];
          const [x1, y1] = at(d, RT);
          const [cx, cy] = at(d, 84);
          const [lx, ly] = at(d, RT + 18);
          const s = state(p);
          return (
            <g key={p}>
              <line x1={x1} y1={y1} x2={CX} y2={CY} stroke={COLOR[s]} strokeWidth="2.4" />
              <rect x={-14} y={-22} width={28} height={44} rx="5" transform={`translate(${cx} ${cy}) rotate(${90 - d})`} fill={COLOR[s]} opacity={s === 'float' ? 0.35 : 0.85} stroke={ui.ink2} />
              <circle cx={x1} cy={y1} r="4.5" fill={ui.ink} />
              <Label x={lx} y={ly + 5} anchor="middle" size={14} color={ui.ink} weight={800}>{p}</Label>
            </g>
          );
        })}
        <g style={{ transform: `rotate(${-rotorDeg}deg)`, transformOrigin: `${CX}px ${CY}px`, transition: reduced ? 'none' : 'transform 0.45s ease-out' }}>
          <circle cx={CX} cy={CY} r={40} fill="#d7d0c2" stroke={ui.ink2} strokeWidth="1.5" />
          <path d={`M${CX},${CY - 34} A34,34 0 0 1 ${CX},${CY + 34} Z`} fill={ui.bad} />
          <path d={`M${CX},${CY - 34} A34,34 0 0 0 ${CX},${CY + 34} Z`} fill={ui.blue} />
          <text x={CX + 17} y={CY + 6} textAnchor="middle" fontSize="15" fontWeight="800" fill="#ffffff">N</text>
          <text x={CX - 17} y={CY + 6} textAnchor="middle" fontSize="15" fontWeight="800" fill="#ffffff">S</text>
        </g>
        <Label x={CX} y={CY + 140} anchor="middle" size={11}>magnet rotor</Label>
        <Label x={20} y={30} size={12} color={ui.ink2}>
          <tspan fill={signal.high} fontWeight="800">orange</tspan> to the supply, <tspan fill={signal.low} fontWeight="800">blue</tspan> to ground, grey off
        </Label>
      </SchematicSvg>
    </FigureFrame>
  );
}
