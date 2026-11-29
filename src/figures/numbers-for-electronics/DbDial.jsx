import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { DB_LANDMARKS, powerRatio, voltageRatio } from './numbersModel.js';

// A half-circle dial from −40 dB to +40 dB. Drag the needle; the voltage ratio (20 log rule) and the
// power ratio (10 log rule) update live, and a sentence explains each landmark.

const W = 480;
const H = 290;
const CX = W / 2;
const CY = 248;
const R = 196;
const DB_MIN = -40;
const DB_MAX = 40;
const theta = (db) => Math.PI * (1 - (db - DB_MIN) / (DB_MAX - DB_MIN));
const at = (db, r) => [CX + r * Math.cos(theta(db)), CY - r * Math.sin(theta(db))];

function ratio(x) {
  if (x >= 100) return Math.round(x).toLocaleString('en-US');
  if (x >= 10) return x.toFixed(1);
  if (x >= 0.01) return x.toPrecision(3);
  return x.toPrecision(2);
}
const signedDb = (db) => `${db > 0 ? '+' : db < 0 ? '−' : ''}${Math.abs(db)} dB`;

export default function DbDial() {
  const svgRef = useRef(null);
  const [db, setDb] = useState(6);
  const vr = voltageRatio(db);
  const pr = powerRatio(db);
  const landmark = DB_LANDMARKS.find((l) => Math.abs(l.db - db) < 0.01);

  const set = (v) => {
    let d = Math.round(Math.min(DB_MAX, Math.max(DB_MIN, v)) * 2) / 2;
    const near = DB_LANDMARKS.find((l) => Math.abs(l.db - d) <= 0.5);
    if (near) d = near.db; // landmarks are slightly magnetic
    setDb(d);
  };
  const onDrag = ({ x, y }) => {
    const th = Math.atan2(CY - Math.min(y, CY), x - CX);
    set(DB_MIN + (1 - th / Math.PI) * (DB_MAX - DB_MIN));
  };
  const [nx, ny] = at(db, R - 22);

  return (
    <FigureFrame
      title="The decibel dial"
      kind="interactive"
      hint="Drag the orange needle round the dial and stop on the landmarks: +6, +20, −3."
      caption="Decibels turn multiplying into adding. For voltage, every 20 dB is × 10 and about 6 dB is × 2. The same decibels mean a bigger factor in power: +6 dB is × 2 in voltage but × 4 in power, and −3 dB is half the power but about 0.707 of the voltage."
      description={`${signedDb(db)}: voltage × ${ratio(vr)}, power × ${ratio(pr)}.${landmark ? ` ${landmark.say}.` : ''}`}
      controls={
        <>
          <Readout label="Decibels" value={signedDb(db)} />
          <Readout label="Voltage ratio (20 log)" value={`× ${ratio(vr)}`} tone="good" />
          <Readout label="Power ratio (10 log)" value={`× ${ratio(pr)}`} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Decibel dial from minus 40 to plus 40">
        <path d={`M${CX - R},${CY} A${R},${R} 0 0 1 ${CX + R},${CY}`} fill="#fffaf0" stroke={ui.ink2} strokeWidth="2" />
        {/* shade losses blue, gains orange */}
        <path d={`M${CX},${CY} L${CX - R},${CY} A${R},${R} 0 0 1 ${CX},${CY - R} Z`} fill={ui.blue} opacity="0.06" />
        <path d={`M${CX},${CY} L${CX},${CY - R} A${R},${R} 0 0 1 ${CX + R},${CY} Z`} fill={ui.accent} opacity="0.07" />
        {Array.from({ length: 17 }, (_, i) => DB_MIN + i * 5).map((d) => {
          const [x1, y1] = at(d, R);
          const [x2, y2] = at(d, R - 8);
          return <line key={d} x1={x1} y1={y1} x2={x2} y2={y2} stroke={ui.ink2} strokeWidth="1.2" />;
        })}
        {DB_LANDMARKS.map((l) => {
          const [x1, y1] = at(l.db, R);
          const [x2, y2] = at(l.db, R - 16);
          const [lx, ly] = at(l.db, R + 15);
          const on = l.db === db;
          return (
            <g key={l.db}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? ui.accent : ui.ink} strokeWidth="2.4" />
              <Label x={lx} y={ly + 4} anchor="middle" size={12} color={on ? ui.accent : ui.ink} weight={800}>
                {l.db > 0 ? `+${l.db}` : l.db < 0 ? `−${-l.db}` : '0'}
              </Label>
            </g>
          );
        })}
        <Label x={CX - R + 4} y={CY + 22} size={11.5} color={ui.blue} weight={700}>
          smaller (loss)
        </Label>
        <Label x={CX + R - 4} y={CY + 22} anchor="end" size={11.5} color={ui.accent} weight={700}>
          bigger (gain)
        </Label>

        {/* read-out in the middle of the dial */}
        <Label x={CX} y={CY - 92} anchor="middle" size={26} color={ui.ink} weight={800}>
          {signedDb(db)}
        </Label>
        <Label x={CX} y={CY - 64} anchor="middle" size={15} color={ui.ok} weight={700}>
          voltage × {ratio(vr)}
        </Label>
        <Label x={CX} y={CY - 44} anchor="middle" size={15} color={ui.ink2} weight={700}>
          power × {ratio(pr)}
        </Label>
        {landmark && (
          <Label x={CX} y={CY - 20} anchor="middle" size={12} color={ui.ink}>
            {landmark.say}
          </Label>
        )}

        <line x1={CX} y1={CY} x2={at(db, 26)[0]} y2={at(db, 26)[1]} stroke={ui.accent} strokeWidth="4" strokeLinecap="round" />
        <line x1={at(db, 128)[0]} y1={at(db, 128)[1]} x2={nx} y2={ny} stroke={ui.accent} strokeWidth="4" strokeLinecap="round" />
        <circle cx={CX} cy={CY} r="7" fill={ui.accent} />
        <DragHandle
          svgRef={svgRef}
          x={nx}
          y={ny}
          axis="xy"
          label="Decibel needle"
          valueText={`${signedDb(db)}, voltage times ${ratio(vr)}, power times ${ratio(pr)}`}
          onDrag={onDrag}
          onStep={(dir, big) => set(db + dir * (big ? 10 : 1))}
        />
      </SchematicSvg>
    </FigureFrame>
  );
}
