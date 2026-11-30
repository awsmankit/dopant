import { useEffect, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { signal, ui } from '../kit/theme.js';
import { useReducedMotion } from '../kit/hooks.js';
import { InputSwitch, KitStyle, ValueTag, Wire } from '../logic/circuitKit.jsx';
import { onActivate } from './keys.js';
import { FlopBox } from './parts.jsx';
import { bitsToHex, registerEdge } from './seqModel.js';

// A 4-bit register: four D flip-flops whose clock pins share one wire. The learner sets the D bits on
// the drawing (nothing happens to Q), then clicks the clock wire to send one rising edge: all four bits
// load at once.

const W = 480;
const BX = [70, 170, 270, 370];
const BY = 72;
const FW = 64;
const FH = 70;
const BUS = 214;
const H = 262;

export default function Register4Bit() {
  const [d, setD] = useState([1, 0, 1, 0]);
  const [q, setQ] = useState([0, 1, 0, 1]);
  const [edges, setEdges] = useState(0);
  const [flash, setFlash] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!flash) return undefined;
    const id = setTimeout(() => setFlash(false), reduced ? 0 : 420);
    return () => clearTimeout(id);
  }, [flash, reduced]);

  const tick = () => {
    setQ(registerEdge(q, d));
    setEdges((n) => n + 1);
    setFlash(true);
  };
  const flip = (i) => setD((b) => b.map((v, j) => (j === i ? 1 - v : v)));
  const same = d.every((v, i) => v === q[i]);
  const clkV = flash ? 1 : 0;

  return (
    <FigureFrame
      title="A register: four flip-flops on one clock wire"
      kind="interactive"
      hint="Click the D bits to set a new number: Q does not move. Then click the clock wire to send one rising edge."
      caption="All four clock pins hang on the same wire, so one rising edge loads all four bits at the same instant, and between edges the register holds its number whatever D does. A 32-bit register is the same thing with 32 flip-flops."
      description={`Four D flip-flops side by side, bit 3 on the left, with one shared clock wire. D = ${d.join('')} (${bitsToHex(d)}), Q = ${q.join('')} (${bitsToHex(q)}). ${same ? 'Q already equals D.' : 'D differs from Q, and Q will change only at the next clock edge.'} Clock edges sent: ${edges}.`}
      controls={
        <>
          <Readout label="D (waiting)" value={`${d.join('')} = ${bitsToHex(d)}`} />
          <Readout label="Q (stored)" value={`${q.join('')} = ${bitsToHex(q)}`} tone={same ? 'good' : undefined} />
          <Readout label="Clock edges" value={edges} />
          <Button primary onClick={tick}>Send a clock edge</Button>
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Four-bit register with clickable D bits and a clickable shared clock wire">
        <KitStyle />
        {BX.map((x, i) => {
          const bit = 3 - i;
          const cx = x + FW / 2;
          return (
            <g key={x}>
              <InputSwitch x={cx} y={30} value={d[i]} label={`D${bit}`} name={`D${bit} input`} size={28} labelSide="left" onToggle={() => flip(i)} />
              <Wire points={[[cx, 44], [cx, BY]]} value={d[i]} width={3} />
              <FlopBox x={x} y={BY} w={FW} h={FH} dPin="top" qPin="bottom" fs={1} />
              <Wire points={[[cx, BY + FH], [cx, BY + FH + 22]]} value={q[i]} width={3} />
              <ValueTag x={cx} y={BY + FH + 34} value={q[i]} size={24} />
              <text x={cx} y={BY + FH + 64} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>
                Q{bit}
              </text>
              {/* clock drop to this flip-flop's clock pin */}
              <Wire points={[[x - 14, BUS], [x - 14, BY + FH - 14], [x, BY + FH - 14]]} value={clkV} width={2.6} />
            </g>
          );
        })}
        <g className="lg-click" role="button" tabIndex={0} aria-label="Send one rising clock edge to all four flip-flops" onClick={tick} onKeyDown={onActivate(tick)}>
          <rect x={20} y={BUS - 14} width={BX[3] - 14 - 20 + 8} height={28} fill="transparent" />
          <Wire points={[[30, BUS], [BX[3] - 14, BUS]]} value={clkV} width={4} />
          <rect className="lg-click__hover" x={20} y={BUS - 8} width={BX[3] - 14 - 20 + 8} height={16} rx="8" fill={ui.accent} opacity="0" />
          <rect x={14} y={BUS + 14} width={186} height={32} rx="9" fill={ui.accent} />
          <text x={107} y={BUS + 35} textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">
            CLK: send a rising edge
          </text>
          <rect className="lg-click__focus" x={10} y={BUS + 10} width={194} height={40} rx="11" fill="none" stroke={ui.ink} strokeWidth="2" />
        </g>
        {BX.map((x) => (
          <circle key={x} cx={x - 14} cy={BUS} r="3.6" fill={flash ? signal.high : signal.low} />
        ))}
        <text x={W - 12} y={BUS + 35} textAnchor="end" fontSize="12" fontWeight="700" fill={same ? ui.ok : ui.accent}>
          {same ? 'Q = D: loaded' : 'D ≠ Q: waits for the edge'}
        </text>
      </svg>
    </FigureFrame>
  );
}
