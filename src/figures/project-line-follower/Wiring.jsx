import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { PARTS as ART } from '../kit/parts/index.js';
import { PartArt } from '../kit/parts/Part.jsx';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { WIRES, BRING_UP } from './lineFollowerData.js';

// The wiring as a block diagram. Every wire is a button: click it to see what it carries. The
// bring-up steps light up the wires to connect and test at each stage, in order.

function layout(narrow) {
  const W = narrow ? 360 : 680;
  const a = narrow ? { x0: 6, x1: 98 } : { x0: 40, x1: 210 };
  const d = narrow ? { x0: 176, x1: 258 } : { x0: 340, x1: 480 };
  const m = narrow ? { x0: 284, x1: 350 } : { x0: 560, x1: 660 };
  const bat = narrow ? { x0: 186, x1: 350 } : { x0: 470, x1: 660 };
  const bank = narrow ? { x0: 6, x1: 132 } : { x0: 40, x1: 210 };
  const sb = narrow ? { x0: 6, x1: 200 } : { x0: 40, x1: 280 };
  const Y = { top: 16, topH: 54, blk0: 104, blk1: 332, v5: 368, gnd: 394, bar0: 428, bar1: 474 };
  const pins = { D4: 140, D5: 160, D7: 180, D8: 200, D6: 232, D9: 252, D10: 272 };
  const drvPin = { D4: 'STBY', D5: 'PWMA', D7: 'AIN1', D8: 'AIN2', D6: 'PWMB', D9: 'BIN1', D10: 'BIN2' };
  const x5 = a.x0 + (narrow ? 16 : 22);
  const xg = a.x0 + (narrow ? 42 : 52);
  const xbus = a.x0 + (narrow ? 72 : 86);
  const xusb = (a.x0 + a.x1) / 2;
  const xvm = d.x0 + 28;
  const xvcc = d.x0 + 22;
  const xdg = d.x0 + (narrow ? 56 : 62);
  const xs5 = sb.x0 + 140;
  const xsg = sb.x0 + 170;
  const xbp = bat.x0 + 30;
  const xbm = bat.x1 - 24;
  const xr = W - 5;
  const P = {
    usb: [[xusb, Y.top + Y.topH], [xusb, Y.blk0]],
    vm: [[xbp, Y.top + Y.topH], [xbp, 86], [xvm, 86], [xvm, Y.blk0]],
    batgnd: [[xbm, Y.top + Y.topH], [xbm, 82], [xr, 82], [xr, Y.gnd]],
    drvgnd: [[xdg, Y.blk1], [xdg, Y.gnd]],
    unognd: [[xg, Y.blk1], [xg, Y.gnd], [xr, Y.gnd]],
    uno5v: [[x5, Y.blk1], [x5, Y.v5], [Math.max(xvcc, xs5), Y.v5]],
    vcc: [[xvcc, Y.v5], [xvcc, Y.blk1]],
    motA: [[d.x1, 152], [m.x0, 152], null, [d.x1, 168], [m.x0, 168]],
    motB: [[d.x1, 262], [m.x0, 262], null, [d.x1, 278], [m.x0, 278]],
    sens5v: [[xs5, Y.v5], [xs5, Y.bar0]],
    sensgnd: [[xsg, Y.gnd], [xsg, Y.bar0]],
    sig: [[xbus, Y.blk1], [xbus, Y.bar0]],
  };
  for (const [pin, y] of Object.entries(pins)) {
    const id = { D4: 'stby', D5: 'pwma', D7: 'ain1', D8: 'ain2', D6: 'pwmb', D9: 'bin1', D10: 'bin2' }[pin];
    P[id] = [[a.x1, y], [d.x0, y]];
  }
  return { W, H: Y.bar1 + 12, a, d, m, bat, bank, sb, Y, pins, drvPin, P, x: { x5, xg, xbus, xusb, xvm, xvcc, xdg, xs5, xsg, xbp, xbm, xr } };
}

const toD = (pts) => {
  let d = '';
  let pen = false;
  for (const p of pts) {
    if (!p) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${p[0]},${p[1]} `;
    pen = true;
  }
  return d;
};

// Blocks take the colours of the real boards: the Uno's blue and the breakouts' red and green solder
// mask with white print, gold pads where the wires land, and mounting holes.
const PCB = { uno: ['#1689a8', '#0f7391'], driver: ['#d23a26', '#b5261a'], sensor: ['#2f7d4f', '#1d5c3a'] };
const SILK = '#f6f4ee';
const Block = ({ x0, x1, y0, y1, fill, pcb, children }) => (
  <g>
    {pcb && (
      <defs>
        <linearGradient id={`lfw-${pcb}`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor={PCB[pcb][0]} />
          <stop offset="1" stopColor={PCB[pcb][1]} />
        </linearGradient>
      </defs>
    )}
    <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx="8" fill={pcb ? `url(#lfw-${pcb})` : fill} stroke={pcb ? '#00000055' : ui.ink} strokeWidth="1.5" />
    {pcb &&
      [[x0 + 8, y0 + 8], [x1 - 8, y0 + 8], [x0 + 8, y1 - 8], [x1 - 8, y1 - 8]].map(([hx, hy]) => (
        <circle key={`${hx},${hy}`} cx={hx} cy={hy} r="3.4" fill="#fbf6ec" stroke="#d8dadc" strokeWidth="1.6" />
      ))}
    {children}
  </g>
);
const Pad = ({ x, y }) => <rect x={x - 3.5} y={y - 3.5} width="7" height="7" rx="1" fill="#d9b45a" stroke="#9c7d2f" strokeWidth="0.8" />;
const TT = ART.ttGearMotor;

export default function Wiring() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const L = layout(narrow);
  const [sel, setSel] = useState({ step: 0 });

  const stepWires = sel.step !== undefined ? BRING_UP[sel.step].wires : null;
  const lit = (id) => (sel.wire ? sel.wire === id : stepWires && stepWires.length ? stepWires.includes(id) : true);
  const selectedWire = sel.wire ? WIRES.find((w) => w.id === sel.wire) : null;
  const step = sel.step !== undefined ? BRING_UP[sel.step] : null;
  const fs = 12.5;

  return (
    <FigureFrame
      title="Wire it, then bring it up in order"
      kind="interactive"
      hint="Click any wire to see what it carries, or pick a bring-up step to light up its wires."
      caption="Two supplies, one ground: the AA pack feeds only the motors, USB feeds the Arduino, and every ground joins one shared rail. Then test one part at a time, so a fault can only be in the part you just added."
      illustrative={`a block diagram, not a breadboard layout: boards keep their real colours, but not their shapes. Pin choices are one workable set for an Uno and a TB6612FNG breakout; any PWM pins work for PWMA and PWMB. Motor artwork: Fritzing project, CC-BY-SA 3.0.`}
      description={`Arduino D4 to STBY, D5 to PWMA, D7 to AIN1, D8 to AIN2, D6 to PWMB, D9 to BIN1, D10 to BIN2. Battery plus to VM; battery minus, driver GND, Arduino GND and sensor GND on one shared ground. Arduino 5V to the driver's VCC and the sensors. Sensors on A0 to A4. Driver outputs A to the left motor, B to the right. ${selectedWire ? `Selected: ${selectedWire.label}. ${selectedWire.what}` : step ? `Step ${sel.step + 1}, ${step.title}: ${step.text}` : ''}`}
      controls={
        <Segmented
          label="Bring-up step"
          value={sel.step}
          options={BRING_UP.map((s, i) => ({ value: i, label: `${i + 1}. ${s.title}` }))}
          onChange={(i) => setSel({ step: i })}
        />
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${L.W} ${L.H}`} role="group" aria-label="Wiring of the line follower; each wire is a button">
        <rect x="0" y="0" width={L.W} height={L.H} fill="#fbf6ec" />
        {/* rails */}
        <text x={L.x.x5 + 6} y={L.Y.v5 - 5} fontSize="11" fill={ui.accent} fontWeight="700">5 V</text>
        <text x={L.x.xsg + 8} y={L.Y.gnd + 14} fontSize="11" fill={ui.ink} fontWeight="700">shared ground</text>

        {/* blocks */}
        <Block x0={L.bank.x0} x1={L.bank.x1} y0={L.Y.top} y1={L.Y.top + L.Y.topH} fill="#e9eef5">
          <text x={(L.bank.x0 + L.bank.x1) / 2} y={L.Y.top + 22} fontSize={fs} fontWeight="700" textAnchor="middle" fill={ui.ink}>USB power</text>
          <text x={(L.bank.x0 + L.bank.x1) / 2} y={L.Y.top + 40} fontSize="11.5" textAnchor="middle" fill={ui.ink2}>laptop or power bank</text>
        </Block>
        <Block x0={L.bat.x0} x1={L.bat.x1} y0={L.Y.top} y1={L.Y.top + L.Y.topH} fill="#3a3a3e">
          <text x={(L.bat.x0 + L.bat.x1) / 2} y={L.Y.top + 24} fontSize={fs} fontWeight="700" textAnchor="middle" fill="#fff">4 × AA, 6 V</text>
          <text x={L.x.xbp} y={L.Y.top + 46} fontSize="13" fontWeight="800" textAnchor="middle" fill="#ff9a8a">+</text>
          <text x={L.x.xbm} y={L.Y.top + 46} fontSize="13" fontWeight="800" textAnchor="middle" fill="#ddd">−</text>
        </Block>
        <Block x0={L.a.x0} x1={L.a.x1} y0={L.Y.blk0} y1={L.Y.blk1} pcb="uno">
          <rect x={L.x.xusb - 13} y={L.Y.blk0 - 6} width="26" height="14" rx="1.5" fill="#c3c8cf" stroke="#7d838b" />
          <text x={L.a.x0 + 8} y={L.Y.blk0 + 24} fontSize={fs} fontWeight="700" fill={SILK}>Arduino Uno</text>
          {Object.entries(L.pins).map(([pin, y]) => (
            <g key={pin}>
              <text x={L.a.x1 - 10} y={y + 4} fontSize="11.5" textAnchor="end" fill={SILK}>{pin}</text>
              <Pad x={L.a.x1} y={y} />
            </g>
          ))}
          <text x={L.x.x5} y={L.Y.blk1 - 10} fontSize="10.5" textAnchor="middle" fill={SILK}>5V</text>
          <text x={L.x.xg} y={L.Y.blk1 - 10} fontSize="10.5" textAnchor="middle" fill={SILK}>GND</text>
          <text x={L.x.xbus} y={L.Y.blk1 - 10} fontSize="10.5" textAnchor="middle" fill={SILK}>A0–A4</text>
          {[L.x.x5, L.x.xg, L.x.xbus].map((x) => <Pad key={x} x={x} y={L.Y.blk1} />)}
          <text x={L.x.xusb} y={L.Y.blk0 + 40} fontSize="10.5" textAnchor="middle" fill={SILK} opacity="0.85">USB</text>
        </Block>
        <Block x0={L.d.x0} x1={L.d.x1} y0={L.Y.blk0} y1={L.Y.blk1} pcb="driver">
          <rect x={(L.d.x0 + L.d.x1) / 2 + 2} y={150} width="20" height="36" rx="1" fill="#1e1e20" />
          <text x={(L.d.x0 + L.d.x1) / 2} y={220} fontSize="11.5" fontWeight="700" textAnchor="middle" fill={SILK}>TB6612FNG</text>
          <text x={L.x.xvm} y={L.Y.blk0 + 18} fontSize="10.5" textAnchor="middle" fill={SILK}>VM</text>
          <Pad x={L.x.xvm} y={L.Y.blk0} />
          {Object.entries(L.pins).map(([pin, y]) => (
            <g key={pin}>
              <text x={L.d.x0 + 9} y={y + 4} fontSize="11" fill={SILK}>{L.drvPin[pin]}</text>
              <Pad x={L.d.x0} y={y} />
            </g>
          ))}
          <text x={L.d.x1 - 8} y={164} fontSize="10.5" textAnchor="end" fill={SILK}>A</text>
          <text x={L.d.x1 - 8} y={274} fontSize="10.5" textAnchor="end" fill={SILK}>B</text>
          {[152, 168, 262, 278].map((y) => <Pad key={y} x={L.d.x1} y={y} />)}
          <text x={L.x.xvcc} y={L.Y.blk1 - 10} fontSize="10.5" textAnchor="middle" fill={SILK}>VCC</text>
          <text x={L.x.xdg} y={L.Y.blk1 - 10} fontSize="10.5" textAnchor="middle" fill={SILK}>GND</text>
          {[L.x.xvcc, L.x.xdg].map((x) => <Pad key={x} x={x} y={L.Y.blk1} />)}
        </Block>
        {[['left', 128, 192], ['right', 238, 302]].map(([name, y0, y1]) => {
          // the TT gear motor itself, its terminals at the left where the wires land
          const w = L.m.x1 - L.m.x0;
          const h = (w * TT.height) / TT.width;
          return (
            <g key={name}>
              <PartArt part={TT} ppi={(w / TT.width) * TT.perInch} at={[L.m.x0, (y0 + y1) / 2 - h / 2]} />
              <text x={(L.m.x0 + L.m.x1) / 2 + 8} y={(y0 + y1) / 2 - 3 - h / 2 - 2} fontSize="11.5" fontWeight="700" textAnchor="middle" fill={ui.ink}>{name}</text>
              <text x={(L.m.x0 + L.m.x1) / 2 + 8} y={(y0 + y1) / 2 + h / 2 + 14} fontSize="11.5" textAnchor="middle" fill={ui.ink}>motor</text>
            </g>
          );
        })}
        <Block x0={L.sb.x0} x1={L.sb.x1} y0={L.Y.bar0} y1={L.Y.bar1} pcb="sensor">
          <text x={L.sb.x0 + 16} y={L.Y.bar1 - 12} fontSize="11.5" fontWeight="700" fill={SILK}>5 sensors</text>
          <text x={L.x.xs5} y={L.Y.bar0 + 18} fontSize="10" textAnchor="middle" fill={SILK}>5V</text>
          <text x={L.x.xsg} y={L.Y.bar0 + 18} fontSize="10" textAnchor="middle" fill={SILK}>GND</text>
          {[L.x.xs5, L.x.xsg, L.x.xbus].map((x) => <Pad key={x} x={x} y={L.Y.bar0} />)}
        </Block>

        {/* wires: thin visible line, thick invisible hit area */}
        {WIRES.map((w) => {
          const on = lit(w.id);
          const pts = L.P[w.id];
          return (
            <g
              key={w.id}
              role="button"
              tabIndex={0}
              aria-pressed={sel.wire === w.id}
              aria-label={`Wire ${w.label}`}
              style={{ cursor: 'pointer' }}
              onClick={() => setSel({ wire: w.id })}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel({ wire: w.id }))}
              opacity={on ? 1 : 0.22}
            >
              <path d={toD(pts)} fill="none" stroke="transparent" strokeWidth="16" />
              {(w.id === 'sig' || w.id === 'sens5v') && <path d={toD(pts)} fill="none" stroke="#fbf6ec" strokeWidth="10" />}
              <path d={toD(pts)} fill="none" stroke={w.color} strokeWidth={sel.wire === w.id ? 5 : w.id === 'sig' ? 4.5 : 2.6} strokeLinejoin="round" strokeLinecap="round" />
            </g>
          );
        })}
        {/* junction dots on the rails */}
        {[[L.x.xvcc, L.Y.v5], [L.x.xs5, L.Y.v5], [L.x.xsg, L.Y.gnd], [L.x.xdg, L.Y.gnd], [L.x.xr, L.Y.gnd]].map(([x, y]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r="3.6" fill={ui.ink} />
        ))}
      </svg>
      <div className={`fk-panel${selectedWire && ['unognd'].includes(selectedWire.id) ? ' fk-panel--ok' : ''}`} aria-live="polite">
        {selectedWire ? (
          <>
            <p className="fk-panel__title">{selectedWire.label}</p>
            <p>{selectedWire.what}</p>
          </>
        ) : (
          <>
            <p className="fk-panel__title">Step {sel.step + 1}: {step.title}</p>
            <p>{step.text}</p>
          </>
        )}
      </div>
    </FigureFrame>
  );
}
