import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { Gate, InputSwitch, KitStyle, ValueTag, Wire } from '../logic/circuitKit.jsx';
import { gatePins } from '../logic/circuitGeom.js';
import { useWidth } from '../logic/circuitHooks.js';
import { LUT2_FUNCTIONS, lut2Address, lut2Function, lut2Init, lut2Inputs, lut2Read } from './fpgaModel.js';

// A 2-input LUT is 4 stored bits. The learner clicks the bits (or a gate on the shelf) and the figure
// names the gate those bits make; flipping a and b moves the highlighted row, whose bit appears at f.

const CORE_W = 380;
const ROW_Y = [78, 118, 158, 198];
const BIT_X = 168;
const MUX_X = 252;
const SHELF = ['AND', 'OR', 'XOR', 'NAND', 'NOR', 'XNOR'];

function activate(e, fn) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fn();
  }
}

// What the bits make: a gate symbol when there is one, otherwise the rule in words.
function ResultPanel({ x, y, fn, a, b, f }) {
  const gw = 56;
  const gh = 44;
  const gx = x + 70;
  const gy = y + 58;
  const pins = fn.gate ? gatePins(fn.gate, gx, gy, gw, gh) : null;
  const ins = fn.gate === 'NOT' || fn.gate === 'BUF' ? [fn.input === 'b' ? ['b', b] : ['a', a]] : [['a', a], ['b', b]];
  return (
    <g>
      <rect x={x} y={y} width={240} height={196} rx="10" fill="#fffaf0" stroke={ui.grid} strokeWidth="1.5" />
      <text x={x + 14} y={y + 24} fontSize="13" fontWeight="700" fill={ui.ink2}>
        These 4 bits make
      </text>
      <text x={x + 14} y={y + 46} fontSize="19" fontWeight="800" fill={ui.accent}>
        {fn.name}
      </text>
      {pins ? (
        <g>
          {pins.ins.map(([px, py], i) => (
            <g key={i}>
              <Wire points={[[x + 30, py], [px, py]]} value={ins[i][1]} />
              <text x={x + 24} y={py + 5} textAnchor="end" fontSize="13" fontWeight="800" fill={ui.ink}>
                {ins[i][0]}
              </text>
            </g>
          ))}
          <Gate type={fn.gate} x={gx} y={gy} w={gw} h={gh} value={f} />
          <Wire points={[pins.out, [pins.out[0] + 34, pins.out[1]]]} value={f} />
          <ValueTag x={pins.out[0] + 48} y={pins.out[1]} value={f} size={18} />
        </g>
      ) : (
        <text x={x + 14} y={y + 92} fontSize="13" fill={ui.ink}>
          <tspan x={x + 14}>no single gate symbol:</tspan>
          <tspan x={x + 14} dy="18">
            f = {fn.name}
          </tspan>
        </text>
      )}
      <text x={x + 14} y={y + 140} fontSize="12.5" fill={ui.ink}>
        {fn.rule}
      </text>
      <text x={x + 14} y={y + 170} fontSize="12" fill={ui.ink2}>
        stored as INIT = {lut2Init(fn.bits)}
      </text>
      <text x={x + 14} y={y + 186} fontSize="11" fill={ui.ink2}>
        (bit 3 on the left)
      </text>
    </g>
  );
}

export default function Lut2GateFinder() {
  const [bits, setBits] = useState([0, 0, 0, 1]);
  const [inp, setInp] = useState({ a: 1, b: 1 });
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;

  const fn = lut2Function(bits);
  const addr = lut2Address(inp.a, inp.b);
  const f = lut2Read(bits, inp.a, inp.b);
  const flipBit = (i) => setBits((s) => s.map((v, k) => (k === i ? 1 - v : v)));
  const flipIn = (n) => setInp((s) => ({ ...s, [n]: 1 - s[n] }));

  const panelX = narrow ? 14 : CORE_W + 6;
  const panelY = narrow ? 250 : 30;
  const shelfY = narrow ? panelY + 214 : 262;
  const W = narrow ? CORE_W : CORE_W + 260;
  const H = narrow ? shelfY + 96 : shelfY + 52;
  const muxTop = ROW_Y[0] - 14;
  const muxBot = ROW_Y[3] + 14;
  const outY = (muxTop + muxBot) / 2;

  return (
    <FigureFrame
      title="Fill 4 bits, get a gate"
      kind="interactive"
      hint="Click the four stored bits to change them and see which gate they make; flip a and b to see which bit reaches f. Or click a gate on the shelf to load its bits."
      caption="A 2-input LUT (look-up table) is a memory of 4 bits. The inputs a and b are the address: they pick one of the 4 rows, and that row's bit is the output. Store a gate's truth table and the LUT becomes that gate: 16 patterns, 16 different functions."
      description={`A two-input look-up table holding the bits ${bits.join(', ')} at addresses 0 to 3 (address = a + 2b). That pattern is ${fn.name}: ${fn.rule}. Inputs a = ${inp.a} and b = ${inp.b} select address ${addr}, so f = ${f}.`}
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: narrow ? undefined : 760, margin: '0 auto' }} role="group" aria-label="Two-input look-up table with clickable bits">
          <KitStyle />
          {/* inputs */}
          <text x={34} y={20} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink2}>
            inputs
          </text>
          <InputSwitch x={40} y={98} value={inp.a} label="a" name="Input a" onToggle={() => flipIn('a')} />
          <InputSwitch x={40} y={178} value={inp.b} label="b" name="Input b" onToggle={() => flipIn('b')} />
          <Wire points={[[53, 98], [72, 98]]} value={inp.a} />
          <Wire points={[[53, 178], [72, 178]]} value={inp.b} />
          <text x={34} y={232} textAnchor="middle" fontSize="12" fill={ui.ink2}>
            <tspan x={40}>address</tspan>
            <tspan x={40} dy="15" fontWeight="800" fill={ui.accent}>
              = {addr}
            </tspan>
          </text>

          {/* the 4 stored bits */}
          <rect x={76} y={44} width={124} height={176} rx="10" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
          <text x={138} y={20} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink}>
            LUT: 4 stored bits
          </text>
          <text x={108} y={60} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ink2}>
            b a
          </text>
          {ROW_Y.map((y, i) => {
            const sel = i === addr;
            const { a, b } = lut2Inputs(i);
            return (
              <g key={i}>
                {sel && <rect x={80} y={y - 16} width={116} height={32} rx="6" fill={ui.accent} opacity="0.2" />}
                <text x={108} y={y + 5} textAnchor="middle" fontSize="13" fontWeight={sel ? 800 : 500} fill={sel ? ui.accent : ui.ink} className="fk-num">
                  {b} {a}
                </text>
                <InputSwitch x={BIT_X} y={y} size={24} value={bits[i]} name={`Stored bit for b = ${b}, a = ${a}`} onToggle={() => flipBit(i)} />
                <Wire points={[[BIT_X + 13, y], [MUX_X, y]]} value={bits[i]} width={sel ? 3.4 : 2} opacity={sel ? 1 : 0.55} />
              </g>
            );
          })}

          {/* the selector: a 4-to-1 multiplexer picked by a and b */}
          <path d={`M${MUX_X},${muxTop} L${MUX_X + 30},${muxTop + 18} L${MUX_X + 30},${muxBot - 18} L${MUX_X},${muxBot} Z`} fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
          <Wire points={[[72, 98], [72, 30], [MUX_X + 15, 30], [MUX_X + 15, muxTop + 9]]} value={inp.a} width={1.6} dashed />
          <Wire points={[[72, 178], [72, 244], [MUX_X + 15, 244], [MUX_X + 15, muxBot - 9]]} value={inp.b} width={1.6} dashed />
          <Wire points={[[MUX_X + 30, outY], [MUX_X + 66, outY]]} value={f} width={3.4} />
          <text x={MUX_X + 82} y={outY - 20} textAnchor="middle" fontSize="15" fontWeight="800" fill={ui.ink}>
            f
          </text>
          <ValueTag x={MUX_X + 82} y={outY} value={f} size={22} />

          <ResultPanel x={panelX} y={panelY} fn={fn} a={inp.a} b={inp.b} f={f} />

          {/* gate shelf */}
          <text x={narrow ? 14 : 20} y={shelfY} fontSize="12" fontWeight="800" fill={ui.ink2}>
            Load a gate's bits:
          </text>
          {SHELF.map((name, i) => {
            const g = LUT2_FUNCTIONS.find((q) => q.name === name);
            const on = g === fn;
            const cols = narrow ? 3 : 6;
            const bw = narrow ? 112 : 96;
            const bx = (narrow ? 14 : 20) + (i % cols) * (bw + 8);
            const by = shelfY + 10 + Math.floor(i / cols) * 40;
            return (
              <g key={name} className="lg-click" role="button" tabIndex={0} aria-pressed={on} aria-label={`Load the bits of ${name}`} onClick={() => setBits(g.bits)} onKeyDown={(e) => activate(e, () => setBits(g.bits))}>
                <rect x={bx} y={by} width={bw} height={32} rx="7" fill={on ? ui.accent : '#fffaf0'} opacity={on ? 0.2 : 1} stroke={ui.ink2} />
                <rect x={bx} y={by} width={bw} height={32} rx="7" fill="none" stroke={on ? ui.accent : ui.ink2} strokeWidth={on ? 2.2 : 1} />
                <text x={bx + bw / 2} y={by + 21} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>
                  {name}
                </text>
                <rect className="lg-click__focus" x={bx - 3} y={by - 3} width={bw + 6} height={38} rx="9" fill="none" stroke={ui.accent} strokeWidth="2" />
              </g>
            );
          })}
        </svg>
      </div>
    </FigureFrame>
  );
}
