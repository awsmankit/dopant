import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { Resistor, Npn, Ground, Dot, Arrowhead } from '../electronics/schematic.jsx';
import { CAR, blackShare, calibrated, clamp, countsToVolts, rawReading } from './lineFollowerModel.js';

// One reflectance sensor seen from the side. The learner drags it across a black line on white paper:
// the reflected beam fades over black, the phototransistor passes less current, the output rises, and
// analogRead's number goes up. Sweeping both ways records the lowest and highest readings, which
// calibrates the sensor to 0 (floor) … 1000 (line). A second sensor with different raw numbers shows
// why each sensor is calibrated on its own.

const H = 446;
const FY = 168; // floor top
const BODY = { top: 44, h: 44, w: 46 };
const RANGE = 40; // mm either side of the line's centre

// Illustrative raw extremes for two sensors (see lineFollowerModel.js RAW).
const SENSORS = {
  a: { floor: 80, line: 900, label: 'Sensor A' },
  b: { floor: 170, line: 640, label: 'Sensor B' },
};

export default function SensorSweep() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 520;
  const W = narrow ? 340 : 440;
  const K = narrow ? 3 : 4; // px per mm across the floor
  const MID = W / 2;
  const [pos, setPos] = useState(-30); // mm, sensor centre relative to the line's centre
  const [which, setWhich] = useState('a');
  const [cal, setCal] = useState({ a: { lo: SENSORS.a.floor, hi: SENSORS.a.floor }, b: null }); // { lo, hi } per sensor

  const raw = SENSORS[which];
  const share = blackShare(pos);
  const count = rawReading(share, raw);
  const volts = countsToVolts(count);
  const c = cal[which];
  const swept = c && c.hi - c.lo > 200;
  const value = swept ? calibrated(count, c.lo, c.hi) : null;

  const move = (mm) => {
    const p = clamp(Math.round(mm * 2) / 2, -RANGE, RANGE);
    setPos(p);
    const r = rawReading(blackShare(p), raw);
    setCal((old) => {
      const o = old[which];
      return { ...old, [which]: o ? { lo: Math.min(o.lo, r), hi: Math.max(o.hi, r) } : { lo: r, hi: r } };
    });
  };

  const sx = MID + pos * K;
  const bodyBottom = BODY.top + BODY.h;
  const led = sx - 12;
  const pt = sx + 12;
  const back = 1 - share; // how much light comes back (relative)

  // bars
  const BX = narrow ? 150 : 172;
  const BW = W - BX - (narrow ? 12 : 22);
  const cx = (v) => BX + (v / 1023) * BW;
  const kx = (v) => BX + (v / 1000) * BW;

  return (
    <FigureFrame
      title="A sensor sees black as less light"
      kind="interactive"
      hint="Drag the sensor across the black line and back. Then switch to sensor B and do it again."
      caption="White paper sends most of the infrared back and black tape very little. In this circuit less light means a higher voltage, so analogRead goes up over the line. Sweeping records each sensor’s own lowest and highest reading, and calibration turns them into the same 0 to 1000 scale."
      illustrative="the two sensors’ raw readings are made-up examples, and the sensor is drawn much higher above the floor than its real 2.5 mm."
      description={`${raw.label} is ${Math.abs(pos)} mm ${pos < 0 ? 'left of' : pos > 0 ? 'right of' : 'over'} the line's centre; ${Math.round(share * 100)} % of the patch it sees is black. The output is ${volts.toFixed(2)} V, analogRead ${count}. ${swept ? `Calibrated between ${c.lo} and ${c.hi}: ${value} of 1000.` : 'Not calibrated yet.'}`}
      controls={
        <>
          <Segmented
            label="Which sensor"
            value={which}
            options={[{ value: 'a', label: 'Sensor A' }, { value: 'b', label: 'Sensor B' }]}
            onChange={(v) => setWhich(v)}
          />
          <Readout label="analogRead" value={count} />
          <Readout label="Calibrated" value={swept ? `${value} / 1000` : 'sweep first'} tone={swept ? 'good' : undefined} />
          <Button onClick={() => setCal((o) => ({ ...o, [which]: null }))}>Forget calibration</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: 640, margin: '0 auto', userSelect: 'none' }} role="group" aria-label="Side view of a reflectance sensor over a black line, its circuit and its readings">
        {/* floor */}
        <rect x="0" y={FY} width={W} height="16" fill="#fbf6ec" stroke={ui.grid} />
        <rect x={MID - (CAR.lineWidth / 2) * K} y={FY} width={CAR.lineWidth * K} height="16" fill="#1d1d1f" />
        <text x="8" y={FY + 32} fontSize="12" fill={ui.ink2}>white paper</text>
        <text x={MID} y={FY + 32} fontSize="12" fill={ui.ink} textAnchor="middle" fontWeight="700">black tape, 19 mm</text>
        {/* patch of floor the sensor sees */}
        <rect x={sx - CAR.spot * K} y={FY - 3} width={2 * CAR.spot * K} height="5" fill={ui.accent} opacity="0.8" />

        {/* beams */}
        <line x1={led} y1={bodyBottom} x2={sx} y2={FY - 2} stroke="#c2410c" strokeWidth="3" strokeDasharray="6 4" opacity="0.85" />
        <line x1={sx} y1={FY - 2} x2={pt} y2={bodyBottom} stroke="#c2410c" strokeWidth={1 + 4 * back} strokeDasharray="6 4" opacity={0.12 + 0.85 * back} />

        {/* sensor body */}
        <g>
          <rect x={sx - BODY.w / 2} y={BODY.top} width={BODY.w} height={BODY.h} rx="5" fill="#1f2937" />
          <rect x={led - 7} y={bodyBottom - 10} width="14" height="10" rx="3" fill="#7aa7e0" />
          <rect x={pt - 7} y={bodyBottom - 10} width="14" height="10" rx="3" fill="#0b0b0c" stroke="#9ca3af" strokeWidth="1" />
          <text x={clamp(led - 4, 40, W - 140)} y={BODY.top - 22} fontSize="12" fill={ui.ink} textAnchor="end">IR LED</text>
          <line x1={clamp(led - 4, 40, W - 140) + 2} y1={BODY.top - 18} x2={led} y2={BODY.top + 2} stroke={ui.ink2} strokeWidth="1" />
          <text x={clamp(pt + 4, 140, W - 8)} y={BODY.top - 8} fontSize="12" fill={ui.ink} textAnchor={pt + 4 > W - 110 ? 'end' : 'start'}>phototransistor</text>
        </g>
        <DragHandle
          svgRef={svgRef}
          x={sx}
          y={BODY.top + BODY.h / 2 - 6}
          axis="x"
          hitRadius={30}
          label="Sensor position across the line"
          valueText={`${pos} millimetres from the line's centre, analogRead ${count}`}
          onDrag={({ x }) => move((x - MID) / K)}
          onStep={(dir, big) => move(pos + dir * (big ? 5 : 1))}
        >
          <circle r="14" fill={ui.accent} opacity="0.25" className="fk-drag__halo" />
          <path d="M-9,0 l5,-5 v10 Z M9,0 l-5,-5 v10 Z" fill="#fff" />
        </DragHandle>

        {/* the circuit */}
        <g>
          <text x="10" y="218" fontSize="12.5" fontWeight="700" fill={ui.ink}>Inside one sensor</text>
          <text x="84" y="240" fontSize="12" fill={ui.ink} textAnchor="middle">5 V</text>
          <line x1="84" y1="244" x2="84" y2="250" stroke={ui.ink} strokeWidth="2.2" />
          <Resistor x1={84} y1={250} x2={84} y2={290} body={32} />
          <line x1="84" y1="290" x2="84" y2="306" stroke={ui.ink} strokeWidth="2.2" />
          <Dot x={84} y={298} />
          <line x1="84" y1="298" x2="148" y2="298" stroke={ui.ink} strokeWidth="2.2" />
          <Arrowhead x={152} y={298} angle={0} size={7} color={ui.ink} />
          <text x="112" y="290" fontSize="12" fill={ui.ink} textAnchor="middle">A0</text>
          <text x="112" y="316" fontSize="12" fontWeight="700" fill={ui.accent} textAnchor="middle">{volts.toFixed(2)} V</text>
          <Npn x={62} y={340} lead={0} circle />
          <Ground x={84} y={374} />
          {[0, 1].map((k) => (
            <g key={k} opacity={0.15 + 0.85 * back}>
              <line x1={14} y1={316 + k * 16} x2={34} y2={328 + k * 16} stroke="#c2410c" strokeWidth="2" />
              <Arrowhead x={36} y={329 + k * 16} angle={31} size={6} color="#c2410c" />
            </g>
          ))}
          <text x="10" y="404" fontSize="11.5" fill={ui.ink2}>more light, more current, lower voltage</text>
        </g>

        {/* raw reading bar */}
        <text x={BX} y="236" fontSize="12.5" fontWeight="700" fill={ui.ink}>analogRead(A0): {count}</text>
        <rect x={BX} y="244" width={BW} height="16" rx="3" fill="#fffaf0" stroke="#dfc59a" />
        <rect x={BX} y="244" width={cx(count) - BX} height="16" rx="3" fill={ui.blue} opacity="0.75" />
        <text x={BX} y="274" fontSize="11" fill={ui.ink2}>0</text>
        <text x={BX + BW} y="238" fontSize="11" fill={ui.ink2} textAnchor="end">1023</text>
        {c && (
          <g fill={ui.accent}>
            <path d={`M${cx(c.lo)},262 l-5,9 h10 Z`} />
            <path d={`M${cx(c.hi)},262 l-5,9 h10 Z`} />
            <text x={cx(c.lo)} y="286" fontSize="11" textAnchor="middle">{c.lo}</text>
            {c.hi - c.lo > 60 && <text x={cx(c.hi)} y="286" fontSize="11" textAnchor="middle">{c.hi}</text>}
          </g>
        )}
        <text x={BX} y="300" fontSize="11" fill={ui.ink2}>▲ lowest and highest seen</text>

        {/* calibrated bar */}
        <text x={BX} y="330" fontSize="12.5" fontWeight="700" fill={ui.ink}>Calibrated: {swept ? value : '—'}</text>
        <rect x={BX} y="338" width={BW} height="16" rx="3" fill="#fffaf0" stroke="#dfc59a" />
        {swept && <rect x={BX} y="338" width={kx(value) - BX} height="16" rx="3" fill={ui.ok} opacity="0.8" />}
        <text x={BX} y="368" fontSize="11" fill={ui.ink2}>0 = floor</text>
        <text x={BX + BW} y="368" fontSize="11" fill={ui.ink2} textAnchor="end">1000 = line</text>
        <text x="10" y="432" fontSize="12" fill={swept ? ui.ok : ui.bad} fontWeight="700">
          {swept ? `(${count} − ${c.lo}) × 1000 ÷ (${c.hi} − ${c.lo}) = ${value}` : 'Not calibrated yet: sweep across the line'}
        </text>
      </svg>
    </FigureFrame>
  );
}
