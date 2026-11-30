import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { Clickable } from './parts.jsx';
import { lipoZone, WINDOW } from './powerProjectsModel.js';

// Aha: a lithium cell is safe only inside a narrow voltage window, 3.0 to 4.2 V for this LiPo. Above
// it, a cell is overcharged; below it, it is damaged. And a cell that has changed shape is finished.
const W = 640;
const H = 360;
const vy = linear([1.6, 4.5], [330, 30]);
const GX = 150;
const GW = 54;

const ZONES = {
  plating: {
    title: 'Overcharged: danger',
    tone: 'bad',
    text: 'Charging much past 4.20 V (Battery University says above 4.30 V for long) plates metallic lithium inside the cell and makes it unsafe. Only a proper lithium charger stops at 4.20 V.',
  },
  over: {
    title: 'Above full',
    tone: 'bad',
    text: 'A lithium charger holds 4.20 V and stops; the protection board cuts off charging if something goes wrong. Never charge with a charger made for NiMH or lead-acid batteries.',
  },
  ok: {
    title: 'Normal use',
    tone: 'ok',
    text: 'Between 4.20 V full and 3.0 V empty. For storage, leave the cell partly charged: Battery University suggests about 40 %, roughly 3.8 V, in a cool place.',
  },
  low: {
    title: 'Over-discharged',
    tone: 'bad',
    text: 'Below 3.0 V the protection board disconnects the cell. Recharge it soon. A raw cell with no protection board keeps draining and is damaged.',
  },
  dead: {
    title: 'Too low: recycle it',
    tone: 'bad',
    text: 'Battery University: a lithium-ion cell kept below 2.0 V for more than a week should be thrown away (taken to battery recycling, not the bin).',
  },
};

const SWOLLEN = {
  title: 'Swollen: stop now',
  tone: 'bad',
  text: 'A pack that has changed shape is finished. Stop using it and do not charge it. Do not press or puncture it. Keep it away from anything that can burn, and take it to battery recycling, not the bin.',
};

export default function LipoWindow() {
  const svgRef = useRef(null);
  const [v, setV] = useState(3.82);
  const [swollen, setSwollen] = useState(false);
  const zone = lipoZone(v);
  const info = swollen ? SWOLLEN : ZONES[zone];
  const set = (val) => setV(Math.round(Math.min(4.45, Math.max(1.7, val)) * 100) / 100);

  const bands = [
    [4.3, 4.5, ui.bad, 0.55],
    [4.2, 4.3, ui.bad, 0.3],
    [3.0, 4.2, ui.ok, 0.35],
    [2.0, 3.0, '#b38600', 0.4],
    [1.6, 2.0, ui.bad, 0.55],
  ];
  const marks = [
    [WINDOW.plating, '4.30 V: lithium plates'],
    [WINDOW.full, '4.20 V full'],
    [WINDOW.storage, '3.8 V storage'],
    [WINDOW.cutoff, '3.0 V empty'],
    [WINDOW.discard, '2.0 V: recycle'],
  ];
  // the pouch: flat, or puffed up
  const PX = 470;
  const PY = 190;
  const puff = swollen ? 26 : 0;

  return (
    <FigureFrame
      title="The safe window of a LiPo cell"
      hint="Drag the cell's voltage up and down the scale, then click the pack to see a swollen one."
      caption="Keep every cell between 4.20 V and 3.0 V. Charge only with a lithium (CC/CV) charger, never short or puncture a cell, store it part-charged, and retire any pack that has swollen."
      illustrative="voltages for a 3.7 V LiPo with a protection board (PKCELL LP-803860, sold by Adafruit); other cells have their own limits in their data sheets."
      description={`A single LiPo cell at ${v.toFixed(2)} V. ${info.title}: ${info.text}`}
      controls={
        <div className={`fk-panel fk-panel--${info.tone}`} aria-live="polite">
          <p className="fk-panel__title">{info.title}</p>
          <p>{info.text}</p>
        </div>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="A voltage scale for one LiPo cell with safe and unsafe zones, and a LiPo pack">
        <Label x={GX + GW / 2} y={20} anchor="middle" size={12} color={ui.ink} weight={700}>one cell</Label>
        {bands.map(([a, b, col, op]) => (
          <rect key={a} x={GX} y={vy(b)} width={GW} height={vy(a) - vy(b)} fill={col} opacity={op} />
        ))}
        <rect x={GX} y={vy(4.5)} width={GW} height={vy(1.6) - vy(4.5)} fill="none" stroke={ui.ink2} />
        {marks.map(([mv, text]) => (
          <g key={mv}>
            <line x1={GX + GW} x2={GX + GW + 10} y1={vy(mv)} y2={vy(mv)} stroke={ui.ink2} />
            <Label x={GX + GW + 14} y={vy(mv) + (mv === WINDOW.plating ? -2 : mv === WINDOW.full ? 10 : 4)} size={11} color={ui.ink}>
              {text}
            </Label>
          </g>
        ))}
        <Label x={GX - 8} y={vy(3.6) + 4} anchor="end" size={12} color={ui.ok} weight={700}>safe</Label>
        <Label x={GX - 8} y={vy(3.6) + 20} anchor="end" size={12} color={ui.ok} weight={700}>window</Label>

        <line x1={GX - 14} x2={GX + GW + 4} y1={vy(v)} y2={vy(v)} stroke={ui.accent} strokeWidth="3" />
        <Label x={GX - 34} y={vy(v) + 5} anchor="end" size={14} color={ui.accent} weight={800}>{v.toFixed(2)} V</Label>
        <DragHandle
          svgRef={svgRef}
          x={GX - 20}
          y={vy(v)}
          axis="y"
          label="Cell voltage"
          valueText={`${v.toFixed(2)} V, ${ZONES[zone].title}`}
          onDrag={(p) => set(vy.invert(p.y))}
          onStep={(d, big) => set(v + d * (big ? 0.1 : 0.02))}
        />

        {/* the pack */}
        <Clickable onClick={() => setSwollen(!swollen)} label={swollen ? 'Swollen pack. Click to show a healthy one.' : 'Healthy pack. Click to show a swollen one.'} pressed={swollen}>
          <rect x={PX - 80} y={PY - 70 - puff / 2} width={160} height={150 + puff} rx="10" fill="transparent" />
          <path
            d={`M${PX - 70},${PY - 60} Q${PX},${PY - 60 - puff} ${PX + 70},${PY - 60} L${PX + 70 + puff / 3},${PY + 70} Q${PX},${PY + 70 + puff} ${PX - 70 - puff / 3},${PY + 70} Z`}
            fill="#c9ccd1"
            stroke={swollen ? ui.bad : ui.ink}
            strokeWidth={swollen ? 3 : 1.6}
          />
          <rect x={PX - 70} y={PY - 82} width={140} height={22} rx="3" fill="#d8b04c" stroke={ui.ink} />
          <Label x={PX} y={PY - 67} anchor="middle" size={11} color={ui.ink} weight={700} stroke="none">protection board</Label>
          <Label x={PX} y={PY + 2} anchor="middle" size={13} color={ui.ink} weight={700} stroke="none">LiPo 3.7 V</Label>
          <Label x={PX} y={PY + 20} anchor="middle" size={12} color={ui.ink} stroke="none">2000 mAh</Label>
          <Label x={PX} y={PY + 104 + puff / 2} anchor="middle" size={12} color={swollen ? ui.bad : ui.accent} weight={700}>
            {swollen ? 'swollen: click to undo' : 'click the pack'}
          </Label>
        </Clickable>
        <path d={`M${PX - 40},${PY - 82} v-24`} stroke={ui.bad} strokeWidth="2.5" />
        <path d={`M${PX + 40},${PY - 82} v-24`} stroke={ui.ink} strokeWidth="2.5" />
      </SchematicSvg>
    </FigureFrame>
  );
}
