import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { Wire, Resistor, Capacitor, Diode, Switch, FlowStyles } from '../electronics/schematic.jsx';
import { hbmPeakCurrent, hbmEnergy, hbmClass } from './amsModel.js';
import { useParentWidth, clickable } from './amsUtil.js';

// Aha: a spark from a finger carries amps for a moment. The protection diodes and the rail clamp
// steer it around the core, so it never reaches a transistor's thin gate oxide.

const VOLTS = [250, 500, 1000, 2000, 4000, 8000];

function pos(narrow) {
  return narrow
    ? { W: 440, H: 330, fs: 13.5, vdd: 46, sig: 110, vss: 268, cap: 58, track: 20, res: [84, 150], sw: [164, 200], pad: 222, node: 270, clamp: 336, core: [362, 434] }
    : { W: 720, H: 320, fs: 13, vdd: 40, sig: 104, vss: 262, cap: 86, track: 34, res: [120, 230], sw: [250, 296], pad: 330, node: 410, clamp: 520, core: [580, 704] };
}

export default function EsdZap() {
  const svgRef = useRef(null);
  const narrow = useParentWidth(svgRef) < 560;
  const [v, setV] = useState(2000);
  const [prot, setProt] = useState(true);
  const [zap, setZap] = useState(0); // 0 idle, 1 zapping, 2 done
  const P = pos(narrow);
  const fs = P.fs;

  useEffect(() => {
    if (zap !== 1) return undefined;
    const t = setTimeout(() => setZap(2), 1600);
    return () => clearTimeout(t);
  }, [zap]);

  const ty = log10([VOLTS[0], VOLTS.at(-1)], [P.vss - 20, P.vdd + 30]);
  const amps = zap === 1 ? 1 : 0;
  const broken = zap > 0 && !prot;
  const nearest = (y) => VOLTS.reduce((b, o) => (Math.abs(ty(o) - y) < Math.abs(ty(b) - y) ? o : b));
  const step = (dir) => setV(VOLTS[Math.min(VOLTS.length - 1, Math.max(0, VOLTS.indexOf(v) + dir))]);
  const fire = () => setZap(1);
  const coreY = P.sig;

  return (
    <FigureFrame
      title="An I/O cell steers a static spark around the core"
      kind="interactive"
      hint="Drag the charge voltage on the left, then click the switch to zap the pad. Click the diodes to remove the protection and zap again."
      caption="The tester is the human-body model: 100 pF, charged up and discharged through 1,500 Ω into the pin. With protection, the diode to VDD turns on and the rail clamp carries the pulse down to VSS; the core never sees it. Without it, the pulse lands on the thin gate oxide of the input transistor."
      illustrative="one positive zap from the pad to VSS; a negative zap would go straight through the lower diode. The current shown is the upper bound, with the chip treated as a short circuit."
      description={`Human-body-model zap of ${v} V. Peak current at most ${hbmPeakCurrent(v).toFixed(2)} A, stored energy ${(hbmEnergy(v) * 1e6).toFixed(0)} µJ. A part that survives it is HBM class ${hbmClass(v)}. Protection is ${prot ? 'in place: the current flows through the upper diode to VDD and down the rail clamp to VSS' : 'removed: the current reaches the core input and breaks the gate oxide'}.`}
      controls={
        <>
          <Readout label="Peak current, at most" value={`${hbmPeakCurrent(v).toFixed(2)} A`} />
          <Readout label="Energy, ½CV²" value={`${(hbmEnergy(v) * 1e6).toFixed(0)} µJ`} />
          <Readout label="Surviving this is HBM class" value={hbmClass(v)} />
          <Readout label="Core input" value={zap === 0 ? 'not zapped yet' : broken ? 'gate oxide broken' : 'safe'} tone={zap === 0 ? undefined : broken ? 'bad' : 'good'} />
          <Button onClick={() => { setProt(true); setZap(0); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${P.W} ${P.H}`} role="group" aria-label="Human-body-model ESD tester connected to an I/O pad with protection diodes and a rail clamp" style={{ userSelect: 'none' }}>
        <FlowStyles />
        {/* rails */}
        <Wire pts={[[P.node, P.vdd], [P.core[1], P.vdd]]} />
        <text x={P.core[1]} y={P.vdd - 8} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>VDD</text>
        <Wire pts={[[P.cap, P.vss], [P.core[1], P.vss]]} />
        <text x={P.core[1]} y={P.vss + 18} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>VSS (ground)</text>

        {/* tester */}
        <Wire pts={[[P.cap, P.vss], [P.cap, P.vss - 66]]} />
        <Capacitor x1={P.cap} y1={P.vss - 66} x2={P.cap} y2={P.sig + 56} />
        <Wire pts={[[P.cap, P.sig + 56], [P.cap, P.sig], [P.res[0], P.sig]]} amps={amps} />
        <Resistor x1={P.res[0]} y1={P.sig} x2={P.res[1]} y2={P.sig} body={narrow ? 40 : 56} />
        <Wire pts={[[P.res[1], P.sig], [P.sw[0], P.sig]]} amps={amps} />
        <text x={P.cap + 18} y={P.vss - 76} fontSize={fs - 1} fill={ui.ink2}>100 pF</text>
        <text x={(P.res[0] + P.res[1]) / 2} y={P.sig - 16} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>1.5 kΩ</text>
        <text x={P.cap - 6} y={P.vdd + 4} fontSize={fs} fontWeight="700" fill={ui.ink}>{narrow ? 'Finger' : 'Finger (human-body model)'}</text>
        <g {...clickable(fire, `Zap the pad with ${v} volts`)}>
          <rect x={P.sw[0] - 8} y={P.sig - 30} width={P.sw[1] - P.sw[0] + 16} height={42} fill="transparent" />
          <Switch x1={P.sw[0]} x2={P.sw[1]} y={P.sig} closed={zap === 1} color={ui.accent} />
          <text x={(P.sw[0] + P.sw[1]) / 2} y={P.sig + 26} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill={ui.accent}>zap</text>
        </g>

        {/* voltage track */}
        <line x1={P.track} x2={P.track} y1={ty(VOLTS[0])} y2={ty(VOLTS.at(-1))} stroke={ui.grid} strokeWidth="5" strokeLinecap="round" />
        <text x={P.track} y={ty(VOLTS.at(-1)) - 14} textAnchor="middle" fontSize={fs - 2} fill={ui.ink2}>charge</text>
        <text x={P.track} y={ty(VOLTS[0]) + 22} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.accent}>{v >= 1000 ? `${v / 1000} kV` : `${v} V`}</text>
        <DragHandle svgRef={svgRef} x={P.track} y={ty(v)} axis="y" label="Charge voltage" valueText={`${v} volts`} onDrag={({ y }) => setV(nearest(y))} onStep={step} />

        {/* pad and the I/O cell */}
        <Wire pts={[[P.sw[1], P.sig], [P.pad, P.sig]]} amps={amps} />
        <rect x={P.pad - 4} y={P.sig - 12} width={24} height={24} fill="#d8b04c" stroke={ui.ink} />
        <text x={P.pad + 8} y={P.sig + 30} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>pad</text>
        <Wire pts={[[P.pad + 20, P.sig], [P.node, P.sig]]} amps={amps} />

        <g {...clickable(() => { setProt((p) => !p); setZap(0); }, prot ? 'Remove the protection diodes and clamp' : 'Put the protection back', prot)} opacity={prot ? 1 : 0.25}>
          <rect x={P.node - 22} y={P.vdd} width={44} height={P.vss - P.vdd} fill="transparent" />
          <Diode x1={P.node} y1={P.sig} x2={P.node} y2={P.vdd} size={20} />
          <Diode x1={P.node} y1={P.vss} x2={P.node} y2={P.sig + 30} size={20} />
          <Wire pts={[[P.node, P.sig + 30], [P.node, P.sig]]} />
          <rect x={P.clamp - 24} y={(P.vdd + P.vss) / 2 - 20} width={48} height={40} rx="6" fill={ui.paper} stroke={ui.ink} strokeWidth="1.8" />
          <text x={P.clamp} y={(P.vdd + P.vss) / 2 - 3} textAnchor="middle" fontSize={fs - 2} fill={ui.ink}>rail</text>
          <text x={P.clamp} y={(P.vdd + P.vss) / 2 + 12} textAnchor="middle" fontSize={fs - 2} fill={ui.ink}>clamp</text>
          <Wire pts={[[P.clamp, P.vdd], [P.clamp, (P.vdd + P.vss) / 2 - 20]]} />
          <Wire pts={[[P.clamp, (P.vdd + P.vss) / 2 + 20], [P.clamp, P.vss]]} />
        </g>
        <text x={P.node - 14} y={P.vdd + 30} textAnchor="end" fontSize={fs - 2} fill={ui.ink2}>{prot ? 'ESD diodes' : 'removed'}</text>

        {/* the current path when protected */}
        {prot && zap === 1 && (
          <>
            <Wire pts={[[P.node, P.sig], [P.node, P.vdd], [P.clamp, P.vdd], [P.clamp, P.vss], [P.cap, P.vss], [P.cap, P.vss - 66]]} amps={amps} color={ui.accent} width={2.6} />
          </>
        )}

        {/* core input */}
        <path d={`M${P.node},${coreY} L${P.clamp - 7},${coreY} A7,7 0 0 1 ${P.clamp + 7},${coreY} L${P.core[0]},${coreY}`} fill="none" stroke={ui.ink} strokeWidth="2.2" />
        {broken && zap === 1 && <Wire pts={[[P.node, coreY], [P.core[0], coreY]]} amps={1} color={ui.bad} />}
        <rect x={P.core[0]} y={coreY - 26} width={P.core[1] - P.core[0]} height={52} rx="7" fill={broken ? '#fbe7e2' : '#e9dcc4'} stroke={broken ? ui.bad : ui.ink2} strokeWidth={broken ? 3 : 1.6} />
        <text x={(P.core[0] + P.core[1]) / 2} y={coreY - 4} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>core input</text>
        <text x={(P.core[0] + P.core[1]) / 2} y={coreY + 13} textAnchor="middle" fontSize={fs - 2} fill={broken ? ui.bad : ui.ink2}>{broken ? 'oxide broken' : narrow ? 'thin oxide' : 'thin gate oxide'}</text>
      </svg>
    </FigureFrame>
  );
}
