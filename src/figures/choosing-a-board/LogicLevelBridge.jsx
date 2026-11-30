import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui, signal } from '../kit/theme.js';
import BoardImage from '../kit/boards/BoardImage.jsx';
import { placeBoard, fitScale } from '../kit/boards/place.js';
import { BOARD_ART, boardCredits } from '../kit/boards/index.js';
import { INPUTS, UNO_INPUT, dividerOut, classify, E12_RANGE, formatOhms } from './boardModel.js';
import { useWidth, pressable } from './boardParts.js';

// A 5 V Uno output wired to a 3.3 V input. A jumper wire across R1 connects them directly; click it
// away and R1 and R2 form a divider. Drag either resistor's value and watch the pin voltage move
// through the receiving chip's LOW, unsure, HIGH and too-high zones. The direction can be flipped to
// show that 3.3 V into the Uno needs no divider at all.

const RX_IDS = ['esp32', 'pico', 'pico2', 'pi5'];
const MAXV = 6;
const fmt = (v) => `${v.toFixed(2)} V`;
const clampIdx = (i) => Math.max(0, Math.min(E12_RANGE.length - 1, Math.round(i)));

function zig(x1, y1, x2, y2, n = 6, amp = 7) {
  const dx = (x2 - x1) / (n * 2);
  const dy = (y2 - y1) / (n * 2);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const px = (-(y2 - y1) / len) * amp;
  const py = ((x2 - x1) / len) * amp;
  let d = `M${x1},${y1}`;
  for (let i = 1; i < n * 2; i += 2) d += ` L${x1 + dx * i + px * (i % 4 === 1 ? 1 : -1)},${y1 + dy * i + py * (i % 4 === 1 ? 1 : -1)}`;
  return `${d} L${x2},${y2}`;
}

// A board's real artwork fitted into a box, under a dark film so the readings on it stay legible.
function BoardBox({ id, box: [x, y, w, h] }) {
  const art = BOARD_ART[id];
  const turn = id.startsWith('pico') ? 90 : 0;
  const k = fitScale(art, w, h, turn);
  const at = placeBoard(art, { x: 0, y: 0, k, turn });
  return (
    <g aria-hidden="true">
      <BoardImage board={art} x={x + (w - at.w) / 2} y={y + (h - at.h) / 2} k={k} turn={turn} />
      <rect x={x} y={y} width={w} height={h} rx="8" fill="#101010" opacity="0.55" />
    </g>
  );
}

const ZONE = {
  low: { label: 'LOW', color: signal.low },
  unsure: { label: 'unsure', color: '#9a8a74' },
  high: { label: 'HIGH', color: ui.ok },
  over: { label: 'too high', color: ui.bad },
};

export default function LogicLevelBridge() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [forward, setForward] = useState(true);
  const [jumper, setJumper] = useState(true);
  const [r1i, setR1i] = useState(0); // 1 kΩ
  const [r2i, setR2i] = useState(4); // 2.2 kΩ
  const [other, setOther] = useState('esp32');

  const r1 = E12_RANGE[r1i];
  const r2 = E12_RANGE[r2i];
  const vin = forward ? 5 : 3.3;
  const vPin = jumper ? vin : dividerOut(vin, r1, r2);
  const rx = forward ? INPUTS[other] : UNO_INPUT;
  const zone = classify(vPin, rx);
  const srcName = forward ? 'Uno' : INPUTS[other].name.split(' (')[0];
  const rxName = forward ? INPUTS[other].name.split(' (')[0] : 'Uno';

  // geometry
  const G = narrow
    ? { W: 400, H: 444, fs: 13, src: [6, 70, 92, 90], A: 118, R1: [136, 196], B: 222, y: 112, rx: [304, 70, 92, 90], r2: [150, 222], gnd: 246, t1: [134, 204, 162], t2: [258, 140, 240], tabs: [8, 286], gauge: { x0: 24, x1: 376, y: 370, horiz: true } }
    : { W: 780, H: 320, fs: 13, src: [14, 70, 140, 100], A: 210, R1: [246, 326], B: 370, y: 120, rx: [470, 70, 140, 100], r2: [158, 238], gnd: 266, t1: [242, 330, 162], t2: [414, 150, 250], tabs: [470, 206], gauge: { x0: 690, y0: 290, y1: 30, x: 700, horiz: false } };
  const { fs } = G;
  const pinX = G.src[0] + G.src[2];
  const rxX = G.rx[0];
  const ga = G.gauge;
  const gpos = (v) => (ga.horiz ? ga.x0 + (v / MAXV) * (ga.x1 - ga.x0) : ga.y0 + (v / MAXV) * (ga.y1 - ga.y0));
  const zones = [
    ['low', 0, rx.vil],
    ['unsure', rx.vil, rx.vih],
    ['high', rx.vih, rx.vmax],
    ['over', rx.vmax, MAXV],
  ];
  const wireColor = zone === 'over' ? ui.bad : signal.high;

  // R1's value is dragged along a horizontal track under it, R2's along a vertical track beside it.
  const t1x = (i) => G.t1[0] + (i / (E12_RANGE.length - 1)) * (G.t1[1] - G.t1[0]);
  const t2y = (i) => G.t2[2] - (i / (E12_RANGE.length - 1)) * (G.t2[2] - G.t2[1]);

  const verdict = {
    over: `${fmt(vPin)} is above the ${rxName}'s ${rx.vmax.toFixed(1)} V maximum input. A voltage this high can damage the pin.`,
    high: `${fmt(vPin)} reads as HIGH: it is between ${rx.vih.toFixed(2)} V and the ${rx.vmax.toFixed(1)} V maximum.`,
    unsure: `${fmt(vPin)} is between ${rx.vil.toFixed(2)} V and ${rx.vih.toFixed(2)} V, where the ${rxName} may read it either way.`,
    low: `${fmt(vPin)} reads as LOW: the divider dropped too much.`,
  }[zone];

  return (
    <FigureFrame
      title="A 5 V output into a 3.3 V input"
      kind="interactive"
      hint="Click the orange jumper wire to remove it, then drag the two resistor values. Pick other boards on the tabs."
      caption="The input sees Vout = Vin × R2 / (R1 + R2). With the jumper in place the full 5 V reaches a pin rated for 3.6 V or less. 1 kΩ and 2.2 kΩ give 3.44 V: safe for the ESP32 and Pico, still too high for the Pi 5, which allows 3.3 V."
      illustrative={`The output is taken as exactly 5 V or 3.3 V and the input draws no current. Limits are each datasheet's input-voltage range. ${boardCredits('uno', 'esp32', 'pico', 'pico2', 'pi5')}`}
      description={`${srcName} output at ${vin} V to the ${rxName} input. ${jumper ? 'Jumper in: connected directly.' : `Divider: R1 ${formatOhms(r1)}, R2 ${formatOhms(r2)}.`} Pin voltage ${fmt(vPin)}. ${verdict}`}
      controls={
        <Segmented
          label="Direction"
          value={forward}
          options={[
            { value: true, label: '5 V Uno → 3.3 V board' },
            { value: false, label: '3.3 V board → 5 V Uno' },
          ]}
          onChange={setForward}
        />
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${G.W} ${G.H}`} role="group" aria-label="Divider between two boards, and a voltage gauge">
        {/* source */}
        <BoardBox id={forward ? 'uno' : other} box={G.src} />
        <text x={G.src[0] + G.src[2] / 2} y={G.src[1] + 24} fontSize={fs + 1} fontWeight="800" fill="#fff" textAnchor="middle">{srcName}</text>
        <text x={G.src[0] + G.src[2] / 2} y={G.src[1] + 42} fontSize={fs - 1} fill="#e8f2f6" textAnchor="middle">output HIGH</text>
        <text x={G.src[0] + G.src[2] / 2} y={G.src[1] + 74} fontSize={fs + 2} fontWeight="800" fill="#ffd9a8" textAnchor="middle">{vin} V</text>
        {/* wires */}
        <line x1={pinX} x2={G.A} y1={G.y} y2={G.y} stroke={signal.high} strokeWidth="3" />
        <circle cx={G.A} cy={G.y} r="4" fill={ui.ink} />
        <line x1={G.A} x2={G.R1[0]} y1={G.y} y2={G.y} stroke={signal.high} strokeWidth="3" />
        <path d={zig(G.R1[0], G.y, G.R1[1], G.y)} stroke={ui.ink} strokeWidth="2.5" fill="none" />
        <line x1={G.R1[1]} x2={G.B} y1={G.y} y2={G.y} stroke={wireColor} strokeWidth="3" />
        <text x={(G.R1[0] + G.R1[1]) / 2} y={G.y - 14} fontSize={fs} fontWeight="700" fill={ui.ink} textAnchor="middle">{`R1 ${formatOhms(r1)}`}</text>
        <circle cx={G.B} cy={G.y} r="4" fill={ui.ink} />
        <line x1={G.B} x2={rxX} y1={G.y} y2={G.y} stroke={wireColor} strokeWidth="3" />
        {/* R2 to ground */}
        <line x1={G.B} x2={G.B} y1={G.y} y2={G.r2[0]} stroke={ui.ink} strokeWidth="2" />
        <path d={zig(G.B, G.r2[0], G.B, G.r2[1])} stroke={ui.ink} strokeWidth="2.5" fill="none" />
        <line x1={G.B} x2={G.B} y1={G.r2[1]} y2={G.gnd} stroke={ui.ink} strokeWidth="2" />
        <path d={`M${G.B - 14},${G.gnd} L${G.B + 14},${G.gnd} M${G.B - 9},${G.gnd + 5} L${G.B + 9},${G.gnd + 5} M${G.B - 4},${G.gnd + 10} L${G.B + 4},${G.gnd + 10}`} stroke={ui.ink} strokeWidth="2" />
        <text x={G.B - 12} y={(G.r2[0] + G.r2[1]) / 2 + 4} fontSize={fs} fontWeight="700" fill={ui.ink} textAnchor="end">R2</text>
        <text x={G.B - 12} y={(G.r2[0] + G.r2[1]) / 2 + fs + 6} fontSize={fs} fill={ui.ink} textAnchor="end">{formatOhms(r2)}</text>

        {/* value tracks */}
        <line x1={G.t1[0]} x2={G.t1[1]} y1={G.t1[2]} y2={G.t1[2]} stroke={ui.grid} strokeWidth="6" strokeLinecap="round" />
        <text x={(G.t1[0] + G.t1[1]) / 2} y={G.t1[2] - 14} fontSize={fs - 2} fill={ui.ink2} textAnchor="middle">drag R1: 1 k to 82 k</text>
        <DragHandle svgRef={svgRef} x={t1x(r1i)} y={G.t1[2]} axis="x" label="R1 value" valueText={formatOhms(r1)}
          onDrag={({ x }) => setR1i(clampIdx(((x - G.t1[0]) / (G.t1[1] - G.t1[0])) * (E12_RANGE.length - 1)))}
          onStep={(d, big) => setR1i((i) => clampIdx(i + d * (big ? 3 : 1)))} />
        <line x1={G.t2[0]} x2={G.t2[0]} y1={G.t2[1]} y2={G.t2[2]} stroke={ui.grid} strokeWidth="6" strokeLinecap="round" />
        <text x={G.t2[0] + 14} y={G.t2[1] + 4} fontSize={fs - 2} fill={ui.ink2}>82 k</text>
        <text x={G.t2[0] + 14} y={G.t2[2] + 4} fontSize={fs - 2} fill={ui.ink2}>1 k</text>
        <DragHandle svgRef={svgRef} x={G.t2[0]} y={t2y(r2i)} axis="y" label="R2 value" valueText={formatOhms(r2)}
          onDrag={({ y }) => setR2i(clampIdx(((G.t2[2] - y) / (G.t2[2] - G.t2[1])) * (E12_RANGE.length - 1)))}
          onStep={(d, big) => setR2i((i) => clampIdx(i + d * (big ? 3 : 1)))} />

        {/* jumper across R1 */}
        <g {...pressable(() => setJumper((j) => !j), jumper ? 'Jumper wire across R1: remove it' : 'Put the jumper wire back', jumper)}>
          {jumper ? (
            <>
              <rect x={G.A - 6} y={G.y - 64} width={G.B - G.A + 12} height="50" fill="transparent" />
              <path d={`M${G.A},${G.y} C${G.A + 10},${G.y - 60} ${G.B - 10},${G.y - 60} ${G.B},${G.y}`} fill="none" stroke={ui.accent} strokeWidth="5" strokeLinecap="round" />
              <text x={(G.A + G.B) / 2} y={G.y - 52} fontSize={fs} fontWeight="800" fill={ui.accent} textAnchor="middle">jumper: direct wire</text>
            </>
          ) : (
            <>
              <rect x={G.A} y={G.y - 70} width={G.B - G.A} height="26" rx="6" fill="#fff3df" stroke={ui.accent} strokeDasharray="4 3" />
              <text x={(G.A + G.B) / 2} y={G.y - 52} fontSize={fs - 1} fontWeight="700" fill={ui.accent} textAnchor="middle">put the jumper back</text>
            </>
          )}
        </g>

        {/* receiver */}
        <BoardBox id={forward ? other : 'uno'} box={G.rx} />
        <text x={rxX + G.rx[2] / 2} y={G.rx[1] + 24} fontSize={fs + 1} fontWeight="800" fill="#fff" textAnchor="middle">{rxName}</text>
        <text x={rxX + G.rx[2] / 2} y={G.rx[1] + 42} fontSize={fs - 1} fill="#e3efe7" textAnchor="middle">input pin</text>
        <text x={rxX + G.rx[2] / 2} y={G.rx[1] + 74} fontSize={fs + 2} fontWeight="800" fill={zone === 'over' ? '#ffb3b3' : '#ffd9a8'} textAnchor="middle">{fmt(vPin)}</text>

        {/* board tabs */}
        <text x={G.tabs[0]} y={G.tabs[1] - 8} fontSize={fs - 1} fill={ui.ink2}>{forward ? '3.3 V board:' : '3.3 V board sending:'}</text>
        {RX_IDS.map((id, i) => {
          const tw = narrow ? 92 : 66;
          const x = G.tabs[0] + (narrow ? i : i % 2) * (tw + 6);
          const ty = G.tabs[1] + (narrow ? 0 : Math.floor(i / 2) * 36);
          const on = other === id;
          return (
            <g key={id} {...pressable(() => setOther(id), INPUTS[id].name, on)}>
              <rect x={x} y={ty} width={tw} height="30" rx="6" fill={on ? ui.accent : '#fffaf0'} stroke={on ? ui.accent : ui.grid} strokeWidth="1.5" />
              <text x={x + tw / 2} y={ty + 20} fontSize={fs} fontWeight={on ? 800 : 600} fill={on ? '#fff' : ui.ink} textAnchor="middle">
                {INPUTS[id].name.split(' (')[0]}
              </text>
            </g>
          );
        })}

        {/* gauge */}
        {zones.map(([z, a, b]) => {
          const p0 = gpos(a);
          const p1 = gpos(b);
          return ga.horiz ? (
            <g key={z}>
              <rect x={p0} y={ga.y} width={Math.max(0, p1 - p0)} height="18" fill={ZONE[z].color} opacity={z === zone ? 1 : 0.45} />
              {p1 - p0 > 34 && <text x={(p0 + p1) / 2} y={ga.y + 13} fontSize={fs - 2} fill="#fff" fontWeight="700" textAnchor="middle">{ZONE[z].label}</text>}
            </g>
          ) : (
            <g key={z}>
              <rect x={ga.x} y={p1} width="18" height={Math.max(0, p0 - p1)} fill={ZONE[z].color} opacity={z === zone ? 1 : 0.45} />
              {p0 - p1 > 16 && <text x={ga.x + 24} y={(p0 + p1) / 2 + 4} fontSize={fs - 2} fill={ZONE[z].color} fontWeight="700">{ZONE[z].label}</text>}
            </g>
          );
        })}
        {ga.horiz ? (
          <g>
            {[0, 1, 2, 3, 4, 5, 6].map((v) => (
              <text key={v} x={gpos(v)} y={ga.y + 34} fontSize={fs - 2} fill={ui.ink2} textAnchor="middle">{`${v} V`}</text>
            ))}
            <path d={`M${gpos(vPin)},${ga.y - 2} l-7,-12 l14,0 Z`} fill={ui.ink} />
            <text x={Math.min(ga.x1 - 30, Math.max(ga.x0 + 30, gpos(vPin)))} y={ga.y - 18} fontSize={fs} fontWeight="800" fill={ui.ink} textAnchor="middle">{`pin ${fmt(vPin)}`}</text>
            <text x={ga.x0} y={ga.y + 54} fontSize={fs - 1} fill={ui.ink2}>{`What the ${rxName} sees`}</text>
          </g>
        ) : (
          <g>
            {[0, 1, 2, 3, 4, 5, 6].map((v) => (
              <text key={v} x={ga.x - 6} y={gpos(v) + 4} fontSize={fs - 2} fill={ui.ink2} textAnchor="end">{`${v} V`}</text>
            ))}
            <path d={`M${ga.x - 2},${gpos(vPin)} l-12,-7 l0,14 Z`} fill={ui.ink} transform={`translate(-26 0)`} />
            <text x={ga.x - 44} y={gpos(vPin) + 4} fontSize={fs} fontWeight="800" fill={ui.ink} textAnchor="end">{fmt(vPin)}</text>
            <text x={ga.x + 9} y={ga.y1 - 12} fontSize={fs - 1} fill={ui.ink2} textAnchor="middle">{rxName} input</text>
          </g>
        )}
      </svg>
      <div className={`fk-panel ${zone === 'high' ? 'fk-panel--ok' : zone === 'over' ? 'fk-panel--bad' : ''}`} aria-live="polite">
        <p className="fk-panel__title">{ZONE[zone].label === 'too high' ? 'Too high for this pin' : `Reads ${ZONE[zone].label}`}</p>
        <p>{verdict}</p>
        {forward && INPUTS[other].note && <p className="fk-panel__meta">{INPUTS[other].note}</p>}
        {!forward && jumper && <p className="fk-panel__meta">3.3 V clears the Uno's 3.0 V threshold by only 0.3 V, so this works without a divider. A divider here would only make it worse.</p>}
      </div>
    </FigureFrame>
  );
}
