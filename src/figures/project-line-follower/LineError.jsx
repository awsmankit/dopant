import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle, useSvgDrag } from '../kit/drag.jsx';
import { ui, materials } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { Arrowhead } from '../electronics/schematic.jsx';
import { CAR, CENTRE, clamp, linePosition, positionToMm, proportional, readingsFor, sensorOffset } from './lineFollowerModel.js';

// The sensor bar from above, over the black line. The learner drags the line sideways. Each sensor's
// calibrated reading appears as a bar right below it; the weighted average turns the five readings
// into one position on a 0 to 4000 scale drawn to line up with the sensors; error = position − 2000;
// and the proportional rule turns the error into the two wheel speeds.

const H = 516;
const RANGE = 46; // mm the line can be dragged either side
const BASE = 120;
const KP = 0.05;
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

export default function LineError() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 520;
  const W = narrow ? 340 : 440;
  const K = narrow ? 3 : 4; // px per mm
  const MID = W / 2;
  const sx = (i) => MID + sensorOffset(i) * K;
  const posX = (p) => MID + positionToMm(p) * K;
  const barMax = narrow ? 120 : 200; // px for analogWrite 255
  const [lineMm, setLineMm] = useState(7.5);
  const [lastError, setLastError] = useState(500);

  const values = readingsFor(lineMm);
  const { position, seen } = linePosition(values);
  const error = seen ? position - CENTRE : lastError;
  const { turn, left, right } = proportional(error, { base: BASE, kp: KP });

  const move = (mm) => {
    const v = clamp(Math.round(mm * 2) / 2, -RANGE, RANGE);
    setLineMm(v);
    const r = linePosition(readingsFor(v));
    if (r.seen) setLastError(r.position - CENTRE);
  };
  const stripDrag = useSvgDrag(svgRef, ({ x }) => move((x - MID) / K));

  const lx = MID + lineMm * K;
  const terms = values.map((v, i) => ({ v, i })).filter((t) => t.v > 50);
  const top = `(${terms.map((t) => `${t.i * 1000}×${t.v}`).join(' + ')})`;
  const bottom = `(${terms.map((t) => t.v).join(' + ')})`;

  const BAR_Y = 268; // baseline of the reading bars
  const BAR_H = 90;
  const PY = 346; // position scale
  const SY = 434; // wheel speeds

  return (
    <FigureFrame
      title="Five readings become one error"
      kind="interactive"
      hint="Drag the black line left and right under the sensor bar."
      caption="Each reading is weighted by its sensor’s number × 1000, so the average lands between the sensors that see the line: 0 under the left sensor, 4000 under the right. Error = position − 2000. A positive error means the line is to the right, so the left wheel speeds up and the right one slows down."
      illustrative="calibrated readings come from a model of a 19 mm line and sensors 15 mm apart that each see an 8 mm patch. Base speed 120 and Kp 0.05 are starting values, not tuned ones."
      description={`The line is ${Math.abs(lineMm)} mm ${lineMm < 0 ? 'left' : lineMm > 0 ? 'right' : ''} of the bar's middle. Readings ${values.join(', ')}. ${seen ? `Position ${position}, error ${signed(error)}.` : `No sensor sees the line; the last error, ${signed(error)}, is kept.`} Left wheel ${left}, right wheel ${right}.`}
      controls={
        <>
          <Readout label="Position" value={seen ? position : 'lost'} />
          <Readout label="Error" value={signed(error)} tone={seen ? undefined : 'bad'} />
          <Readout label="Left wheel" value={left} />
          <Readout label="Right wheel" value={right} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: 640, margin: '0 auto', userSelect: 'none' }} role="group" aria-label="Sensor bar over the line, the five readings, the position and the wheel speeds">
        {/* floor and line */}
        <rect x="0" y="14" width={W} height="134" fill="#fbf6ec" stroke={ui.grid} />
        <rect x={lx - (CAR.lineWidth / 2) * K} y="14" width={CAR.lineWidth * K} height="134" fill="#1d1d1f" {...stripDrag} />
        {/* bar */}
        <rect x={sx(0) - 26} y="58" width={sx(4) - sx(0) + 52} height="44" rx="5" fill={materials.solderMask.color} opacity="0.92" pointerEvents="none" />
        {values.map((v, i) => (
          <g key={i} pointerEvents="none">
            <circle cx={sx(i)} cy="80" r={CAR.spot * K} fill={v > 500 ? ui.accent : '#f6e7c8'} opacity={0.25 + 0.75 * (v / 1000)} stroke="#fff" strokeWidth="1.5" />
            <rect x={sx(i) - 10} y="36" width="20" height="18" rx="5" fill="#fffaf0" stroke={ui.ink2} strokeWidth="1" />
            <text x={sx(i)} y="50" fontSize="13" fill={ui.ink} textAnchor="middle" fontWeight="800">{i}</text>
          </g>
        ))}
        <rect x={sx(0) - 30} y="20" width="50" height="16" rx="4" fill="#fffaf0" pointerEvents="none" />
        <text x={sx(0) - 26} y="32" fontSize="11.5" fill={ui.ink2} pointerEvents="none">sensor</text>
        <DragHandle
          svgRef={svgRef}
          x={lx}
          y="128"
          axis="x"
          label="Line position under the sensor bar"
          valueText={`${lineMm} millimetres right of centre; error ${signed(error)}`}
          onDrag={({ x }) => move((x - MID) / K)}
          onStep={(d, big) => move(lineMm + d * (big ? 7.5 : 1.5))}
        >
          <circle r="14" fill={ui.accent} opacity="0.3" className="fk-drag__halo" />
          <circle r="8" fill={ui.accent} stroke="#fff" strokeWidth="2" />
          <path d="M-20,0 l6,-5 v10 Z M20,0 l-6,-5 v10 Z" fill={ui.accent} />
        </DragHandle>

        {/* readings */}
        <text x="8" y="176" fontSize="12.5" fontWeight="700" fill={ui.ink}>Calibrated readings</text>
        <line x1={sx(0) - 26} x2={sx(4) + 26} y1={BAR_Y} y2={BAR_Y} stroke={ui.ink2} />
        {values.map((v, i) => (
          <g key={i}>
            <rect x={sx(i) - 14} y={BAR_Y - (v / 1000) * BAR_H} width="28" height={(v / 1000) * BAR_H} fill={v > 50 ? ui.blue : ui.grid} opacity="0.8" />
            <text x={sx(i)} y={BAR_Y - (v / 1000) * BAR_H - 5} fontSize="12" textAnchor="middle" fill={ui.ink}>{v}</text>
            <text x={sx(i)} y={BAR_Y + 15} fontSize="11.5" textAnchor="middle" fill={ui.ink2}>×{i * 1000}</text>
          </g>
        ))}

        {/* position scale */}
        {seen ? (
          <>
            <text x="8" y={PY - 38} fontSize="12" fill={ui.ink}>position = {top}</text>
            <text x="8" y={PY - 20} fontSize="12" fill={ui.ink}>{'\u2003\u2003\u2003'}÷ {bottom} = <tspan fontWeight="700">{position}</tspan></text>
          </>
        ) : (
          <text x="8" y={PY - 20} fontSize="12" fontWeight="700" fill={ui.bad}>No sensor sees the line: keep the last error</text>
        )}
        <line x1={sx(0)} x2={sx(4)} y1={PY} y2={PY} stroke={ui.ink} strokeWidth="2" />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line x1={sx(i)} x2={sx(i)} y1={PY - 5} y2={PY + 5} stroke={ui.ink} />
            <text x={sx(i)} y={PY + 20} fontSize="11.5" textAnchor="middle" fill={i === 2 ? ui.ink : ui.ink2} fontWeight={i === 2 ? 700 : 400}>{i * 1000}</text>
          </g>
        ))}
        <text x={sx(2)} y={PY + 34} fontSize="11" textAnchor="middle" fill={ui.ink2}>centre</text>
        {seen && <path d={`M${posX(position)},${PY - 4} l-7,-12 h14 Z`} fill={ui.accent} />}
        {Math.abs(error) > 20 && (
          <g>
            <line x1={sx(2)} x2={posX(CENTRE + error) - Math.sign(error) * 8} y1={PY + 50} y2={PY + 50} stroke={ui.accent} strokeWidth="3" />
            <Arrowhead x={posX(CENTRE + error)} y={PY + 50} angle={error > 0 ? 0 : 180} size={9} />
          </g>
        )}
        <text x={sx(2) + (error >= 0 ? -6 : 6)} y={PY + 54} fontSize="12.5" fontWeight="700" fill={ui.accent} textAnchor={error >= 0 ? 'end' : 'start'}>
          error {signed(error)}
        </text>

        {/* wheel speeds */}
        <text x="8" y={SY} fontSize="12.5" fontWeight="700" fill={ui.ink}>turn = 0.05 × {signed(error)} = {signed(turn)}</text>
        {[
          ['left', `120 + ${turn}`, left, ui.accent],
          ['right', `120 − ${turn}`, right, ui.ok],
        ].map(([name, sum, v, color], k) => (
          <g key={name}>
            <text x="8" y={SY + 26 + k * 26} fontSize="12" fill={ui.ink}>{name} wheel</text>
            <rect x="92" y={SY + 14 + k * 26} width={(v / 255) * barMax} height="16" rx="3" fill={color} opacity="0.85" />
            <text x={98 + (v / 255) * barMax} y={SY + 26 + k * 26} fontSize="12" fill={ui.ink}>{sum.replace('+ -', '− ').replace('− -', '+ ')} → {v}</text>
          </g>
        ))}
      </svg>
    </FigureFrame>
  );
}
