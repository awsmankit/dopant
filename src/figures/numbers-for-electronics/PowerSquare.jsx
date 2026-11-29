import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { currentForPower, powerFromCurrent } from './numbersModel.js';

// The current through the bench's 220 Ω LED resistor drawn as the side of a square. The square's area
// is I × I, and the heat is that area times 220 Ω. Faint copies of the starting square tile the new one.

const R = 220;
const I0 = 0.0139; // the bench's LED current
const P0 = powerFromCurrent(I0, R);
const I_LIMIT = currentForPower(0.25, R); // the ¼ W rating
const I_MAX = 0.04;
const W = 440;
const H = 340;
const OX = 64;
const OY = 300;
const SIDE = 260; // px for 40 mA
const px = (amps) => (amps / I_MAX) * SIDE;

const mW = (w) => `${(w * 1000).toFixed(1)} mW`;
const mAfmt = (a) => `${(a * 1000).toFixed(1)} mA`;

export default function PowerSquare() {
  const svgRef = useRef(null);
  const [amps, setAmps] = useState(I0 * 2);
  const p = powerFromCurrent(amps, R);
  const times = p / P0;
  const over = p > 0.25;
  const s = px(amps);
  const tile = px(I0);
  const n = Math.ceil(amps / I0);
  const set = (a) => setAmps(Math.round(Math.min(I_MAX, Math.max(0.002, a)) * 10000) / 10000);

  return (
    <FigureFrame
      title="Twice the current, four times the heat"
      kind="interactive"
      hint="Drag the orange corner of the square. Each faint tile is the starting 13.9 mA square."
      caption="The side of the square is the current; its area, times 220 Ω, is the heat. Twice the side holds four tiles: twice the current, four times the heat. The dashed square is the ¼ W limit of a small resistor."
      illustrative="the current is set freely here to show the square; on the bench, the supply and the resistor set it."
      description={`At ${mAfmt(amps)} the 220 Ω resistor makes ${mW(p)}, which is ${times.toFixed(2)} times the ${mW(P0)} at 13.9 mA. The ¼ W limit is reached at ${mAfmt(I_LIMIT)}.`}
      controls={
        <>
          <Readout label="Current I" value={mAfmt(amps)} />
          <Readout label="I² × R" value={`${(amps * 1000).toFixed(1)}² mA² × 220 Ω`} />
          <Readout label="Heat P" value={mW(p)} tone={over ? 'bad' : 'good'} />
          <Readout label="Times the start" value={`× ${times.toFixed(2)}`} />
          <Button onClick={() => setAmps(I0 * 2)}>Twice 13.9 mA</Button>
          <Button onClick={() => setAmps(I0 * Math.SQRT2)}>× √2</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A square whose side is the current through a 220 ohm resistor">
        <defs>
          <clipPath id="nfe-square-clip">
            <rect x={OX} y={OY - s} width={s} height={s} />
          </clipPath>
        </defs>
        {/* grid every 10 mA */}
        {[0, 0.01, 0.02, 0.03, 0.04].map((a) => (
          <g key={a}>
            <line x1={OX + px(a)} x2={OX + px(a)} y1={OY} y2={OY - SIDE} stroke={ui.grid} />
            <line x1={OX} x2={OX + SIDE} y1={OY - px(a)} y2={OY - px(a)} stroke={ui.grid} />
            <Label x={OX + px(a)} y={OY + 18} anchor="middle" size={11.5}>
              {a * 1000}
            </Label>
            <Label x={OX - 8} y={OY - px(a) + 4} anchor="end" size={11.5}>
              {a * 1000}
            </Label>
          </g>
        ))}
        <Label x={OX + SIDE / 2} y={OY + 34} anchor="middle" size={12} color={ui.ink}>
          current (mA)
        </Label>
        <Label x={OX - 40} y={OY - SIDE - 12} size={12} color={ui.ink}>
          current (mA)
        </Label>

        {/* the square and its tiles */}
        <rect x={OX} y={OY - s} width={s} height={s} fill={over ? ui.bad : ui.accent} opacity="0.2" />
        <g clipPath="url(#nfe-square-clip)">
          {Array.from({ length: n * n }, (_, k) => {
            const i = k % n;
            const j = Math.floor(k / n);
            return (
              <rect key={k} x={OX + i * tile} y={OY - (j + 1) * tile} width={tile} height={tile} fill="none" stroke={ui.ink2} strokeWidth="1.2" strokeDasharray="3 3" />
            );
          })}
        </g>
        <rect x={OX} y={OY - tile} width={tile} height={tile} fill={ui.blue} opacity="0.18" />
        <rect x={OX} y={OY - s} width={s} height={s} fill="none" stroke={over ? ui.bad : ui.accent} strokeWidth="2.5" />
        {/* the ¼ W limit */}
        <rect x={OX} y={OY - px(I_LIMIT)} width={px(I_LIMIT)} height={px(I_LIMIT)} fill="none" stroke={ui.bad} strokeWidth="1.8" strokeDasharray="7 5" />
        <Label x={OX + px(I_LIMIT) + 6} y={OY - px(I_LIMIT) + 14} size={11.5} color={ui.bad} weight={700}>
          ¼ W limit
        </Label>
        <Label x={OX + px(I_LIMIT) + 6} y={OY - px(I_LIMIT) + 28} size={11} color={ui.bad}>
          at 33.7 mA
        </Label>
        <Label x={OX + tile / 2} y={OY - tile / 2 + 4} anchor="middle" size={10.5} color={ui.blue} weight={700}>
          42.5 mW
        </Label>
        {s > 70 && (
          <Label x={OX + s / 2} y={OY - s + 20} anchor="middle" size={14} color={over ? ui.bad : ui.ink} weight={800}>
            {mW(p)}
          </Label>
        )}
        <DragHandle
          svgRef={svgRef}
          x={OX + s}
          y={OY - s}
          axis="xy"
          label="Current, the side of the square"
          valueText={`${mAfmt(amps)}, ${mW(p)}`}
          onDrag={({ x, y }) => set((((x - OX) + (OY - y)) / 2 / SIDE) * I_MAX)}
          onStep={(dir, big) => set(amps + dir * (big ? 0.005 : 0.0005))}
        />
      </SchematicSvg>
    </FigureFrame>
  );
}
