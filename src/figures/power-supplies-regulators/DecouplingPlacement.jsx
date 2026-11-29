import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Label, SchematicSvg } from '../electronics/schematic.jsx';
import { DECAP, decouplingDip, pinVoltage, STEP_AT_NS } from './powerModel.js';

// Aha: when a chip suddenly needs more current, it comes from the nearest capacitor, and the inductance
// of the loop from the power pin through that capacitor and back to ground sets the dip. Drag the same
// 100 nF capacitor away from the pin and the loop, and the dip, grow until the capacitor does nothing.
const W = 640;
const H = 400;
const REG = { x0: 24, x1: 112 };
const CHIP = { x0: 528, x1: 616 };
const YV = 70; // VDD trace
const YG = 140; // ground trace
const PIN = CHIP.x0 - 22; // closest capacitor position
const FAR = REG.x1 + 20;
const P = { l: 70, r: 616, t: 250, b: 350 };
const T_END = 12;
const tx = linear([0, T_END], [P.l, P.r]);
const vy = linear([3.08, 3.31], [P.b, P.t]);
const mv = (v) => `${Math.round(v * 1000)} mV`;

function wave(r) {
  const pts = [];
  for (let t = 0; t <= T_END; t += 0.05) pts.push(`${tx(t).toFixed(1)},${vy(Math.max(3.08, pinVoltage(t, r))).toFixed(1)}`);
  return pts.join(' ');
}

export default function DecouplingPlacement() {
  const svgRef = useRef(null);
  const [xc, setXc] = useState(PIN);
  const [fitted, setFitted] = useState(true);
  const fraction = (PIN - xc) / (PIN - FAR);
  const r = decouplingDip(fitted ? fraction : null);
  const none = decouplingDip(null);
  const good = fitted && r.helps && fraction < 0.25;
  const loopColor = !fitted ? ui.bad : good ? ui.ok : ui.bad;
  const clampX = (x) => Math.min(PIN, Math.max(FAR, x));
  const where = fraction < 0.03 ? 'right at the pin' : `${Math.round(fraction * 100)} % of the way to the regulator`;

  return (
    <FigureFrame
      title="A decoupling capacitor only helps if it is close"
      kind="interactive"
      hint="Drag the 100 nF capacitor away from the chip's power pin and watch the shaded loop and the dip on the chip's supply."
      caption="When the chip suddenly draws more current, the regulator is too far away and too slow; the current comes from the nearest capacitor. The longer the loop from the power pin through the capacitor and back to ground, the bigger the dip."
      illustrative="the 10 nH path, the 2 nH of the capacitor's own inductance and the 20 mA step are the chapter's assumed numbers; the loop inductance is assumed to grow in proportion to distance, and resistance and ringing are ignored."
      description={`The chip's current rises by 20 mA in 1 ns. ${fitted ? `A 100 nF capacitor sits ${where}; the loop inductance is ${(r.lLoop * 1e9).toFixed(1)} nH` : 'There is no capacitor; the whole 10 nH path to the regulator is in the loop'}, so the supply at the pin dips by ${mv(r.dip)} (${mv(none.dip)} with no capacitor).`}
      controls={
        <>
          <Segmented label="Capacitor" value={fitted} onChange={setFitted} options={[{ value: true, label: 'Fitted' }, { value: false, label: 'Removed' }]} />
          <Readout label="Loop inductance" value={`${(r.lLoop * 1e9).toFixed(1)} nH`} />
          <Readout label="Dip at the chip" value={mv(r.dip)} tone={good ? 'good' : 'bad'} />
        </>
      }
    >
      <SchematicSvg svgRef={svgRef} width={W} height={H} label="Top view of a regulator, two supply traces and a chip, with a movable decoupling capacitor">
        {/* board */}
        <rect x="8" y="16" width={W - 16} height={176} rx="10" fill={ui.page} opacity="0.45" />
        {/* the current loop from the pin, through the capacitor, back to ground */}
        <rect x={fitted && r.helps ? xc : REG.x1} y={YV} width={CHIP.x0 - (fitted && r.helps ? xc : REG.x1)} height={YG - YV} fill={loopColor} opacity="0.2" style={{ transition: 'fill 200ms' }} />
        {/* traces */}
        <line x1={REG.x1} x2={CHIP.x0} y1={YV} y2={YV} stroke="#c47a45" strokeWidth="7" strokeLinecap="round" />
        <line x1={REG.x1} x2={CHIP.x0} y1={YG} y2={YG} stroke="#c47a45" strokeWidth="7" strokeLinecap="round" />
        <Label x={(REG.x1 + CHIP.x0) / 2} y={YV - 14} anchor="middle" size={12}>supply trace</Label>
        <Label x={(REG.x1 + CHIP.x0) / 2} y={YG + 24} anchor="middle" size={12}>ground trace</Label>
        <Label x={(REG.x1 + CHIP.x0) / 2} y={YG + 42} anchor="middle" size={11.5} color={ui.ink2}>whole path to the regulator: 10 nH</Label>

        {/* regulator */}
        <rect x={REG.x0} y={YV - 26} width={REG.x1 - REG.x0} height={YG - YV + 52} rx="8" fill={ui.paper} stroke={ui.ink} strokeWidth="1.6" />
        <Label x={(REG.x0 + REG.x1) / 2} y={(YV + YG) / 2 - 2} anchor="middle" size={13} color={ui.ink} weight={700}>regulator</Label>
        <Label x={(REG.x0 + REG.x1) / 2} y={(YV + YG) / 2 + 15} anchor="middle" size={11}>3.3 V, slow</Label>

        {/* chip */}
        <rect x={CHIP.x0} y={YV - 26} width={CHIP.x1 - CHIP.x0} height={YG - YV + 52} rx="6" fill={ui.ink} />
        <text x={(CHIP.x0 + CHIP.x1) / 2} y={(YV + YG) / 2 - 2} textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff">chip</text>
        <rect x={CHIP.x0 - 10} y={YV - 6} width="12" height="12" fill="#c9ccd1" stroke={ui.ink} />
        <rect x={CHIP.x0 - 10} y={YG - 6} width="12" height="12" fill="#c9ccd1" stroke={ui.ink} />
        <Label x={CHIP.x1 - 4} y={YV - 34} anchor="end" size={11.5} color={ui.ink} weight={700}>VDD pin</Label>
        <Label x={CHIP.x1 - 4} y={YG + 42} anchor="end" size={11.5} color={ui.ink} weight={700}>GND pin</Label>
        <text x={(CHIP.x0 + CHIP.x1) / 2} y={(YV + YG) / 2 + 24} textAnchor="middle" fontSize="11" fill="#f6d2b3">draws +20 mA</text>
        <text x={(CHIP.x0 + CHIP.x1) / 2} y={(YV + YG) / 2 + 38} textAnchor="middle" fontSize="11" fill="#f6d2b3">in 1 ns</text>

        {/* the capacitor, dragged along the traces */}
        {fitted ? (
          <DragHandle
            svgRef={svgRef}
            x={xc}
            y={(YV + YG) / 2}
            axis="x"
            label="Capacitor position"
            valueText={`${where}, dip ${mv(r.dip)}`}
            onDrag={({ x }) => setXc(clampX(x))}
            onStep={(dir, big) => setXc((v) => clampX(v - dir * (big ? 60 : 15)))}
          >
            <circle r="30" fill={ui.accent} opacity="0.16" className="fk-drag__halo" />
            <line x1="0" x2="0" y1={-(YG - YV) / 2} y2="-10" stroke={ui.ink} strokeWidth="3" />
            <line x1="0" x2="0" y1="10" y2={(YG - YV) / 2} stroke={ui.ink} strokeWidth="3" />
            <rect x="-11" y="-12" width="22" height="24" rx="3" fill="#b8925a" stroke={ui.ink} strokeWidth="1.6" />
            <path d="M-4,-3 L0,-7 L4,-3 M-4,3 L0,7 L4,3" transform="rotate(90)" stroke="#fff" strokeWidth="1.6" fill="none" />
          </DragHandle>
        ) : null}
        {fitted && <Label x={xc} y={YV - 34} anchor="middle" size={12} color={ui.accent} weight={700}>100 nF</Label>}

        {/* what the chip sees */}
        <Label x={P.l} y={P.t - 18} size={13} color={ui.ink} weight={700}>supply at the chip's pin</Label>
        {[3.1, 3.2, 3.3].map((v) => (
          <g key={v}>
            <line x1={P.l} x2={P.r} y1={vy(v)} y2={vy(v)} stroke={ui.grid} />
            <Label x={P.l - 6} y={vy(v) + 4} anchor="end" size={11}>{v.toFixed(1)} V</Label>
          </g>
        ))}
        {[0, 3, 6, 9, 12].map((t) => (
          <Label key={t} x={tx(t)} y={P.b + 18} anchor="middle" size={11}>{t} ns</Label>
        ))}
        {fitted && <polyline points={wave(none)} fill="none" stroke={ui.ink2} strokeWidth="1.6" strokeDasharray="4 3" opacity="0.7" />}
        <polyline points={wave(r)} fill="none" stroke={good ? ui.ok : ui.bad} strokeWidth="2.6" />
        <Label x={tx(STEP_AT_NS + 1) + 12} y={vy(DECAP.vdd - r.dip) + 4} size={12.5} color={good ? ui.ok : ui.bad} weight={800}>dip {mv(r.dip)}</Label>
        {fitted && r.helps && <Label x={tx(STEP_AT_NS + 1) + 12} y={vy(DECAP.vdd - none.dip) + 4} size={11} color={ui.ink2}>no capacitor: {mv(none.dip)}</Label>}
      </SchematicSvg>
    </FigureFrame>
  );
}
