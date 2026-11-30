import { useMemo, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { SchematicSvg, Label, Arrowhead } from '../electronics/schematic.jsx';
import { simulateCascade, CASCADE_DEFAULTS } from './droneModel.js';
import { Hit } from './quadParts.jsx';

// Aha: the angle loop only asks for a rotation rate; the rate loop, fed straight from the gyro, makes
// the drone rotate at that rate. Run the same loops too slowly and the rate loop overshoots, rings, and
// finally flips the drone.

const W = 640;
const H = 572;
const RATES = [50, 100, 400, 1000];
const SECONDS = CASCADE_DEFAULTS.seconds;
const BY = 90; // block row
const FY = 182; // feedback row
const BH = 44;
const CLK = { x: 566, y: 24 };
const P = { l: 58, r: 20 };
const xs = linear([0, SECONDS], [P.l, W - P.r]);
const angY = linear([-10, 50], [384, 248]);
const rateY = linear([-250, 250], [544, 422]);
const RATE_C = ui.blue;
const ANGLE_C = ui.accent;

const BLOCKS = {
  stick: { x: 46, w: 72, y: BY, name: 'Stick', loop: 'outer' },
  angle: { x: 168, w: 112, y: BY, name: 'Angle loop', sub: 'P', loop: 'outer' },
  rate: { x: 312, w: 112, y: BY, name: 'Rate loop', sub: 'PID', loop: 'inner' },
  mixer: { x: 454, w: 104, y: BY, name: 'Mixer +', sub: 'motors', loop: 'inner' },
  drone: { x: 582, w: 88, y: BY, name: 'Drone', loop: 'inner' },
  imu: { x: 582, w: 88, y: FY, name: 'Gyro', sub: '+ accel', loop: 'inner' },
  filter: { x: 168, w: 112, y: FY, name: 'Filter', sub: 'angle', loop: 'outer' },
};

function text(k, sp, hz) {
  const ms = (1000 / hz).toFixed(hz >= 400 ? 1 : 0);
  return {
    stick: `In Angle mode the stick asks for a tilt angle, here ${sp}°. In Rate (Acro) mode it would ask for a rotation rate instead, and this outer loop would be skipped.`,
    angle: `A P controller: rate wanted = ${CASCADE_DEFAULTS.angleP} × (angle wanted − angle measured), capped at ${CASCADE_DEFAULTS.maxRate} °/s. Far from the target it asks for a fast rotation, close to it a slow one.`,
    rate: `A PID controller on the rate error: rate wanted minus the gyro's measured rate. It decides how hard to twist the drone, and it runs every ${ms} ms here.`,
    mixer: 'Turns the rate loop’s roll output into faster left motors and slower right ones (the mixer lesson).',
    drone: 'The speed difference twists the frame, so its rotation rate changes, and the angle follows the rate.',
    imu: 'The gyroscope measures the rotation rate directly, every loop, and feeds the rate loop. The accelerometer goes to the filter.',
    filter: 'The complementary filter blends gyro and accelerometer into an angle (the lesson above) and feeds the angle loop.',
  }[k];
}

function Block({ k, b, sel, onSel }) {
  const on = sel === k;
  const col = b.loop === 'outer' ? ANGLE_C : RATE_C;
  return (
    <Hit label={`${b.name} ${b.sub ?? ''}`} pressed={on} onClick={() => onSel(k)}>
      <rect x={b.x - b.w / 2} y={b.y - BH / 2} width={b.w} height={BH} rx="8" fill={on ? col : '#fffaf0'} stroke={col} strokeWidth={on ? 3 : 2} />
      <Label x={b.x} y={b.sub ? b.y - 3 : b.y + 5} anchor="middle" size={12.5} color={on ? '#fff' : ui.ink} weight={700} stroke={on ? 'none' : ui.paper}>{b.name}</Label>
      {b.sub && <Label x={b.x} y={b.y + 13} anchor="middle" size={11.5} color={on ? '#fff' : ui.ink2} stroke={on ? 'none' : ui.paper}>{b.sub}</Label>}
    </Hit>
  );
}

function Arrow({ x1, y1, x2, y2, color = ui.ink2 }) {
  const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="2" />
      <Arrowhead x={x2} y={y2} angle={ang} size={7} color={color} />
    </g>
  );
}

const line = (rows, key, sy, lo, hi) => rows.map((r, i) => `${i ? 'L' : 'M'}${xs(r.t).toFixed(1)},${sy(Math.max(lo, Math.min(hi, r[key]))).toFixed(1)}`).join(' ');

export default function CascadeLoop() {
  const svgRef = useRef(null);
  const [sel, setSel] = useState('rate');
  const [sp, setSp] = useState(20);
  const [hz, setHz] = useState(400);
  const sim = useMemo(() => simulateCascade({ setpoint: sp, loopHz: hz }), [sp, hz]);
  const outer = BLOCKS[sel].loop === 'outer';
  const verdict = sim.diverged ? 'unstable: the drone flips' : sim.settled ? 'settles on the target' : 'still shaking';
  const peakRate = Math.max(...sim.rows.map((r) => Math.abs(r.rate)));
  const nextHz = () => setHz(RATES[(RATES.indexOf(hz) + 1) % RATES.length]);
  const B = BLOCKS;
  const half = (k) => B[k].w / 2;

  return (
    <FigureFrame
      title="An angle loop feeding a rate loop"
      kind="interactive"
      hint="Click a block to see its job, drag the orange setpoint on the angle plot, and click the clock to change how often the loops run."
      caption="The angle loop turns an angle error into a rotation rate to aim for; the rate loop, fed straight from the gyro, delivers that rate. Gains that are smooth at 400 Hz ring at 100 Hz and flip the drone at 50 Hz."
      illustrative="One roll axis with invented gains; the rate loop uses only its P and I terms, and its output sets the angular acceleration directly. Real gains are tuned for the loop rate they run at."
      description={`Loop rate ${hz} Hz, target ${sp}°. Selected block: ${B[sel].name}. ${text(sel, sp, hz)} Result: ${verdict}; peak rotation rate ${Math.min(9999, peakRate).toFixed(0)} °/s.`}
      controls={
        <>
          <Readout label="Loop rate" value={`${hz} Hz (every ${(1000 / hz).toFixed(hz >= 400 ? 1 : 0)} ms)`} />
          <Readout label="Result" value={verdict} tone={sim.settled ? 'good' : 'bad'} />
          <Button onClick={() => { setHz(400); setSp(20); }}>Reset</Button>
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Cascaded control block diagram with angle and rate plots">
        {/* outer loop shading */}
        <rect x={B.stick.x - half('stick') - 8} y={BY - 40} width={B.angle.x + half('angle') - B.stick.x + half('stick') + 16} height={FY - BY + 80} rx="12" fill={ANGLE_C} opacity={outer ? 0.1 : 0.04} />
        <rect x={B.rate.x - half('rate') - 8} y={BY - 40} width={B.imu.x + half('imu') - B.rate.x + half('rate') + 16} height={FY - BY + 80} rx="12" fill={RATE_C} opacity={outer ? 0.04 : 0.1} />
        <Label x={B.stick.x - half('stick')} y={BY - 46} size={11.5} color={ANGLE_C} weight={700}>outer: angle</Label>
        <Label x={B.rate.x - half('rate')} y={BY - 46} size={11.5} color={RATE_C} weight={700}>inner: rate</Label>

        <Arrow x1={B.stick.x + half('stick')} y1={BY} x2={B.angle.x - half('angle') - 2} y2={BY} color={ANGLE_C} />
        <Arrow x1={B.angle.x + half('angle')} y1={BY} x2={B.rate.x - half('rate') - 2} y2={BY} color={ANGLE_C} />
        <Arrow x1={B.rate.x + half('rate')} y1={BY} x2={B.mixer.x - half('mixer') - 2} y2={BY} color={RATE_C} />
        <Arrow x1={B.mixer.x + half('mixer')} y1={BY} x2={B.drone.x - half('drone') - 2} y2={BY} color={RATE_C} />
        <Arrow x1={B.drone.x} y1={BY + BH / 2} x2={B.imu.x} y2={FY - BH / 2 - 2} color={ui.ink2} />
        <line x1={B.imu.x - half('imu')} y1={FY} x2={B.filter.x + half('filter') + 2} y2={FY} stroke={ui.ink2} strokeWidth="2" />
        <Arrowhead x={B.filter.x + half('filter') + 2} y={FY} angle={180} size={7} color={ui.ink2} />
        <Arrow x1={B.rate.x} y1={FY} x2={B.rate.x} y2={BY + BH / 2 + 2} color={RATE_C} />
        <circle cx={B.rate.x} cy={FY} r="3.5" fill={ui.ink2} />
        <Label x={B.rate.x + 6} y={FY - 22} size={11} color={RATE_C} weight={700}>rate</Label>
        <Arrow x1={B.filter.x} y1={FY - BH / 2} x2={B.filter.x} y2={BY + BH / 2 + 2} color={ANGLE_C} />
        <Label x={B.filter.x + 6} y={FY - 36} size={11} color={ANGLE_C} weight={700}>angle</Label>

        {Object.entries(BLOCKS).map(([k, b]) => <Block key={k} k={k} b={b} sel={sel} onSel={setSel} />)}

        {/* the loop clock */}
        <Hit label={`Loop rate ${hz} Hz. Press to change.`} onClick={nextHz}>
          <rect x={CLK.x - 64} y={CLK.y - 16} width={128} height={32} rx="16" fill={ui.ink} />
          <circle cx={CLK.x - 42} cy={CLK.y} r="9" fill="none" stroke="#fff" strokeWidth="2" />
          <line x1={CLK.x - 42} y1={CLK.y} x2={CLK.x - 42} y2={CLK.y - 6} stroke="#fff" strokeWidth="2" />
          <line x1={CLK.x - 42} y1={CLK.y} x2={CLK.x - 37} y2={CLK.y + 2} stroke="#fff" strokeWidth="2" />
          <text x={CLK.x + 8} y={CLK.y + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff">{hz} Hz</text>
        </Hit>
        <Label x={CLK.x - 72} y={CLK.y + 5} anchor="end" size={11.5}>both loops run at</Label>

        {/* angle plot */}
        <g opacity={outer ? 1 : 0.55}>
          <Label x={P.l} y={238} size={12} color={ANGLE_C} weight={700}>angle (dashed: target)</Label>
          {[0, 20, 40].map((v) => (
            <g key={v}>
              <line x1={P.l} x2={W - P.r} y1={angY(v)} y2={angY(v)} stroke={ui.grid} />
              <Label x={P.l - 6} y={angY(v) + 4} anchor="end" size={11}>{v}°</Label>
            </g>
          ))}
          <line x1={P.l} x2={W - P.r} y1={angY(sp)} y2={angY(sp)} stroke={ANGLE_C} strokeWidth="1.6" strokeDasharray="6 4" />
          <path d={line(sim.rows, 'angle', angY, -10, 50)} fill="none" stroke={ANGLE_C} strokeWidth="2.6" />
        </g>
        <DragHandle
          svgRef={svgRef}
          x={xs(SECONDS * 0.88)}
          y={angY(sp)}
          axis="y"
          label="Target angle"
          valueText={`${sp} degrees`}
          onDrag={({ y }) => setSp(Math.round(Math.max(5, Math.min(40, angY.invert(y)))))}
          onStep={(dir, big) => setSp((s) => Math.max(5, Math.min(40, s + dir * (big ? 5 : 1))))}
        />

        {/* rate plot */}
        <g opacity={outer ? 0.55 : 1}>
          <Label x={P.l} y={412} size={12} color={RATE_C} weight={700}>rotation rate (dashed: rate the angle loop asks for)</Label>
          {[-200, 0, 200].map((v) => (
            <g key={v}>
              <line x1={P.l} x2={W - P.r} y1={rateY(v)} y2={rateY(v)} stroke={ui.grid} />
              <Label x={P.l - 6} y={rateY(v) + 4} anchor="end" size={11}>{v}</Label>
            </g>
          ))}
          <path d={line(sim.rows, 'rateSet', rateY, -250, 250)} fill="none" stroke={RATE_C} strokeWidth="1.6" strokeDasharray="6 4" />
          <path d={line(sim.rows, 'rate', rateY, -250, 250)} fill="none" stroke={RATE_C} strokeWidth="2.4" />
        </g>
        {[0, 0.4, 0.8, 1.2].map((t) => (
          <Label key={t} x={xs(t)} y={H - 10} anchor="middle" size={11}>{t} s</Label>
        ))}
        {sim.diverged && (
          <Label x={(P.l + W - P.r) / 2} y={angY(30)} anchor="middle" size={14} color={ui.bad} weight={700}>unstable: the drone flips over</Label>
        )}
      </SchematicSvg>
      <div className="fk-panel" aria-live="polite">
        <p>
          <span className="fk-panel__title">{B[sel].name} {B[sel].sub ?? ''}</span>: {text(sel, sp, hz)}
        </p>
      </div>
    </FigureFrame>
  );
}
