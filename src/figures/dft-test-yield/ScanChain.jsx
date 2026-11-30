import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Toggle } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { InputSwitch, KitStyle, ValueTag, Wire } from '../logic/circuitKit.jsx';
import { SCAN_LOGIC, logicOut, scanClock } from './dftModel.js';
import { useNarrow } from './useNarrow.js';

// Four scan flip-flops. Each has a multiplexer in front: scan enable = 1 picks the scan path (the
// previous flip-flop), 0 picks the logic. Shift a pattern in, capture once, shift the answer out.

const W = 520;
const H = 292;
const CX = [122, 217, 312, 407];
const FF_Y = 166;
const FF_H = 56;
const Q_Y = 194;
const MUX_IN0 = 180;
const MUX_IN1 = 208;
const CLOUD = { x: 70, y: 52, w: 370, h: 76 };
const STUCK = { index: 1, value: 0 };

const muxPath = (cx) => `M${cx - 46},${FF_Y + 4} L${cx - 30},${FF_Y + 12} L${cx - 30},${FF_Y + FF_H - 12} L${cx - 46},${FF_Y + FF_H - 4} Z`;

export default function ScanChain() {
  // On phones the same drawing is shown smaller, so its text is drawn larger to stay readable.
  const [wrapRef, narrow] = useNarrow();
  const fs = (n) => (narrow ? Math.round(n * 1.65) : n);
  const [q, setQ] = useState([0, 0, 0, 0]);
  const [se, setSe] = useState(1);
  const [si, setSi] = useState(1);
  const [defect, setDefect] = useState(false);
  const [cap, setCap] = useState(null); // { from, expected } after a capture
  const [outSince, setOutSince] = useState([]);
  const [clocks, setClocks] = useState(0);
  const [msg, setMsg] = useState('Scan enable is 1, so the four flip-flops form one shift register. Set scan in, then press Clock. Four clocks load any pattern you like; the first bit you shift in ends up in F4.');

  const clock = () => {
    setClocks((n) => n + 1);
    if (se) {
      const r = scanClock(q, { se: 1, si });
      setQ(r.q);
      if (cap) {
        const got = [...outSince, r.out];
        setOutSince(got);
        const want = [cap.expected[3], cap.expected[2], cap.expected[1], cap.expected[0]];
        if (got.length === 4) {
          const bad = got.findIndex((b, i) => b !== want[i]);
          setMsg(
            bad === -1
              ? `All four answers match what a good chip gives (${want.join(' ')}, F4 first). This pattern finds no fault. The next pattern was shifted in at the same time.`
              : `Mismatch: the bit from F${4 - bad} is ${got[bad]}, a good chip gives ${want[bad]}. This chip is faulty, and the tester knows which flip-flop saw it.`,
          );
          setCap(null);
          setOutSince([]);
        } else {
          setMsg(`Shift out: ${r.out} left on scan out (a good chip gives ${want[got.length - 1]}). ${4 - got.length} more to read.`);
        }
      } else {
        setMsg(`Shift: F1 took ${si} from scan in, every bit moved one place right, and ${q[3]} left on scan out.`);
      }
    } else {
      const expected = logicOut(q);
      const got = logicOut(q, defect ? STUCK : null);
      setQ(got);
      setCap({ from: q, expected });
      setOutSince([]);
      setMsg(`Capture: with scan enable at 0, each flip-flop loaded the logic's answer to ${q.join(' ')}: now ${got.join(' ')}. Set scan enable back to 1 and clock four times to read it out.`);
    }
  };

  const reset = () => {
    setQ([0, 0, 0, 0]);
    setSe(1);
    setSi(1);
    setCap(null);
    setOutSince([]);
    setClocks(0);
    setMsg('Reset. Scan enable is 1: set scan in and press Clock to shift.');
  };

  const scanCol = se ? ui.accent : ui.grid;

  return (
    <FigureFrame
      title="A scan chain: shift in, capture, shift out"
      kind="interactive"
      hint="Click scan in to pick each bit and press Clock four times to load a pattern. Then click scan enable to 0, clock once to capture, set it back to 1 and clock the answer out."
      caption="In test mode the flip-flops become one long shift register, so a tester can set every flip-flop and read every flip-flop through two pins. One clock with scan enable at 0 lets the logic between them do its work."
      illustrative="four flip-flops and invented logic; a real chain holds thousands of flip-flops and a chip has hundreds of chains."
      description={`Flip-flops F1 to F4 hold ${q.join(' ')}. Scan enable ${se}, scan in ${si}. ${defect ? 'A defect forces F2’s logic input to 0.' : 'No defect.'} ${msg}`}
      controls={
        <>
          <Button primary onClick={clock}>Clock</Button>
          <Readout label="Clocks" value={clocks} />
          <Toggle label="Put a defect in the logic (F2's input stuck at 0)" checked={defect} onChange={setDefect} />
          <Button onClick={reset}>Reset</Button>
        </>
      }
    >
      <div ref={wrapRef}>
      <svg className="fk-svg" viewBox={`0 0 ${W} ${narrow ? H + 14 : H}`} role="group" aria-label="Four scan flip-flops with their multiplexers and the logic between them">
        <KitStyle />
        <InputSwitch x={30} y={28} value={se} onToggle={() => setSe((v) => 1 - v)} name="Scan enable" size={28} />
        <text x={56} y={34} fontSize={fs(13)} fontWeight="800" fill={ui.ink}>scan enable</text>
        <text x={narrow ? 190 : 170} y={34} fontSize={fs(13.5)} fontWeight="700" fill={se ? ui.accent : ui.ink2}>
          {se ? (narrow ? '1: shift' : '1: shift along the chain') : narrow ? '0: load logic' : '0: load from the logic'}
        </text>

        {/* logic cloud and its paths */}
        <rect {...CLOUD} height={narrow ? 88 : CLOUD.h} rx="22" fill="#f6e4c4" stroke={se ? ui.ink2 : ui.accent} strokeWidth={se ? 1.4 : 2.8} strokeDasharray={se ? '5 4' : undefined} />
        <text x={CLOUD.x + 20} y={CLOUD.y + (narrow ? 24 : 20)} fontSize={fs(12)} fontWeight="700" fill={se ? ui.ink2 : ui.accent}>{narrow ? (se ? 'logic (not used now)' : 'logic (used now)') : `logic between the flip-flops${se ? ' (ignored while shifting)' : ' (used on capture)'}`}</text>
        {SCAN_LOGIC.map((g, i) => (
          <text key={g.label} x={CLOUD.x + (narrow ? 14 : 20) + (i % 2) * (narrow ? 186 : 180)} y={CLOUD.y + (narrow ? 52 : 44) + Math.floor(i / 2) * (narrow ? 28 : 19)} fontSize={fs(12.5)} fill={defect && i === STUCK.index ? ui.bad : ui.ink}>
            {defect && i === STUCK.index ? (narrow ? 'F2 ← 0 (stuck)' : `${g.label} (stuck 0)`) : g.label}
          </text>
        ))}
        {CX.map((cx) => (
          <g key={`l${cx}`}>
            <line x1={cx + 36} x2={cx + 36} y1={Q_Y} y2={CLOUD.y + (narrow ? 88 : CLOUD.h)} stroke={ui.ink2} strokeWidth="1.2" opacity="0.45" />
            <Wire points={[[cx - 54, CLOUD.y + (narrow ? 88 : CLOUD.h)], [cx - 54, MUX_IN0], [cx - 46, MUX_IN0]]} value={undefined} width={se ? 1.6 : 2.8} opacity={se ? 0.5 : 1} />
          </g>
        ))}

        {/* scan path */}
        <InputSwitch x={28} y={MUX_IN1} value={si} onToggle={() => setSi((v) => 1 - v)} name="Scan in" size={28} />
        <text x={narrow ? 6 : 28} y={MUX_IN1 + 22 + fs(13)} textAnchor={narrow ? 'start' : 'middle'} fontSize={fs(13)} fontWeight="800" fill={ui.ink}>scan in</text>
        <path d={`M42,${MUX_IN1} H${CX[0] - 46}`} stroke={scanCol} strokeWidth={se ? 3 : 1.6} fill="none" />
        {CX.slice(0, 3).map((cx, i) => (
          <path key={`s${cx}`} d={`M${cx + 28},${Q_Y} H${cx + 44} V${MUX_IN1} H${CX[i + 1] - 46}`} stroke={scanCol} strokeWidth={se ? 3 : 1.6} fill="none" />
        ))}
        <path d={`M${CX[3] + 28},${Q_Y} H476`} stroke={scanCol} strokeWidth={se ? 3 : 1.6} fill="none" />
        <ValueTag x={494} y={Q_Y} value={outSince.length ? outSince[outSince.length - 1] : q[3]} size={22} />
        <text x={narrow ? 516 : 494} y={Q_Y + 18 + fs(13)} textAnchor={narrow ? 'end' : 'middle'} fontSize={fs(13)} fontWeight="700" fill={ui.ink}>scan</text>
        <text x={narrow ? 516 : 494} y={Q_Y + 20 + fs(13) * 2} textAnchor={narrow ? 'end' : 'middle'} fontSize={fs(13)} fontWeight="700" fill={ui.ink}>out</text>

        {/* flip-flops with their muxes */}
        {CX.map((cx, i) => (
          <g key={`f${cx}`}>
            <path d={muxPath(cx)} fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
            <text x={cx - 41} y={MUX_IN0 + 4} fontSize="10" fill={se ? ui.ink2 : ui.accent} fontWeight="700">0</text>
            <text x={cx - 41} y={MUX_IN1 + 4} fontSize="10" fill={se ? ui.accent : ui.ink2} fontWeight="700">1</text>
            <line x1={cx - 30} x2={cx - 22} y1={Q_Y} y2={Q_Y} stroke={ui.ink} strokeWidth="2" />
            <rect x={cx - 22} y={FF_Y} width="50" height={FF_H} rx="5" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.8" />
            <path d={`M${cx - 22},${FF_Y + FF_H - 14} l8,6 l-8,6`} fill="none" stroke={ui.ink2} strokeWidth="1.3" />
            <text x={cx + 3} y={FF_Y - 7} textAnchor="middle" fontSize={fs(13.5)} fontWeight="800" fill={ui.ink}>F{i + 1}</text>
            <ValueTag x={cx + 4} y={Q_Y} value={q[i]} size={24} />
          </g>
        ))}

        {/* what came out after the capture */}
        <text x={10} y={narrow ? 272 : 262} fontSize={fs(13)} fill={ui.ink2}>
          {cap ? `read out so far (F4 first): ${outSince.join(' ') || '–'}` : `flip-flops now hold ${q.join(' ')}`}
        </text>
        <text x={10} y={narrow ? 298 : 282} fontSize={fs(13)} fill={ui.ink2}>
          {cap ? `a good chip gives: ${[cap.expected[3], cap.expected[2], cap.expected[1], cap.expected[0]].join(' ')}` : 'each clock moves every bit one place right'}
        </text>
      </svg>
      </div>
      <div className="fk-panel" aria-live="polite">
        <p>{msg}</p>
      </div>
    </FigureFrame>
  );
}
