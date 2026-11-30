import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { InputSwitch, Junction, KitStyle, ValueTag, Wire } from '../logic/circuitKit.jsx';
import { useWidth } from '../logic/circuitHooks.js';
import { COUNTER_LUTS, counterNext, counterValue, deviceCounts, lut2Address, lut2Inputs } from './fpgaModel.js';

// Two LUT + flip-flop pairs from one logic block, wired as a 2-bit counter. The LUTs work out the next
// value all the time; the flip-flops copy it only when the learner clicks the clock. Clicking a LUT bit
// changes what the block computes (and can break the counter).

const C = deviceCounts();
const LUT_X = 72;
const LUT_W = 112;
const FF_X = 248;
const FF_W = 62;
const ROWS = [
  { lutY: 62, ffY: 96 }, // pair 0: computes q0
  { lutY: 210, ffY: 244 }, // pair 1: computes q1
];
const BUS = [
  { x: 36, y: 22 }, // q0 feedback
  { x: 52, y: 38 }, // q1 feedback
];
const OUT_X = [408, 424];
const CORE_W = 450;

function activate(e, fn) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fn();
  }
}

function ClickBox({ x, y, w, h, label, onClick, primary = false, children }) {
  return (
    <g className="lg-click" role="button" tabIndex={0} aria-label={label} onClick={onClick} onKeyDown={(e) => activate(e, onClick)}>
      <rect x={x} y={y} width={w} height={h} rx="8" fill={primary ? ui.accent : '#fffaf0'} stroke={primary ? ui.accent : ui.ink2} strokeWidth="1.5" />
      {children}
      <rect className="lg-click__focus" x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx="10" fill="none" stroke={ui.ink} strokeWidth="2" />
    </g>
  );
}

// a small CLB: 8 LUT + 2 flip-flop rows, the two used by the counter highlighted
function ClbInset({ x, y }) {
  return (
    <g>
      <text x={x} y={y} fontSize="12" fontWeight="800" fill={ui.ink}>
        Where it lives
      </text>
      <text x={x} y={y + 16} fontSize="11" fill={ui.ink2}>
        one 7-series CLB:
      </text>
      <text x={x} y={y + 30} fontSize="11" fill={ui.ink2}>
        {C.clbLuts} LUTs, {C.clbFfs} flip-flops
      </text>
      {Array.from({ length: 8 }, (_, i) => {
        const used = i < 2;
        const ry = y + 42 + i * 15;
        return (
          <g key={i}>
            <rect x={x} y={ry} width={44} height={11} rx="2" fill={used ? ui.accent : '#efe2c8'} opacity={used ? 0.85 : 1} stroke={ui.ink2} strokeWidth="0.8" />
            <rect x={x + 50} y={ry} width={20} height={11} rx="2" fill={used ? ui.accent : '#fff'} opacity={used ? 0.85 : 1} stroke={ui.ink2} strokeWidth="0.8" />
            <rect x={x + 74} y={ry} width={20} height={11} rx="2" fill="#fff" stroke={ui.ink2} strokeWidth="0.8" />
          </g>
        );
      })}
      <text x={x + 22} y={y + 172} textAnchor="middle" fontSize="10" fill={ui.ink2}>
        LUT
      </text>
      <text x={x + 72} y={y + 172} textAnchor="middle" fontSize="10" fill={ui.ink2}>
        flip-flops
      </text>
      <text x={x + 104} y={y + 58} fontSize="10.5" fontWeight="700" fill={ui.accent}>
        ← in use
      </text>
    </g>
  );
}

export default function LutFlipFlopCounter() {
  const [luts, setLuts] = useState(COUNTER_LUTS);
  const [q, setQ] = useState([0, 0]);
  const [history, setHistory] = useState([0]);
  const [wrapRef, width] = useWidth();
  const narrow = width < 620;

  const next = counterNext(luts, q);
  const addr = lut2Address(q[0], q[1]);
  const isCounter = luts.every((l, i) => l.every((v, k) => v === COUNTER_LUTS[i][k]));
  const tick = () => {
    setQ(next);
    setHistory((h) => [...h, counterValue(next)].slice(-6));
  };
  const reset = () => {
    setQ([0, 0]);
    setHistory([0]);
  };
  const flipBit = (l, i) => setLuts((s) => s.map((bits, k) => (k === l ? bits.map((v, j) => (j === i ? 1 - v : v)) : bits)));

  const clockY = 372;
  const W = narrow ? CORE_W : CORE_W + 170;
  const H = 400;

  return (
    <FigureFrame
      title="LUTs work out the next value, flip-flops hold it"
      kind="interactive"
      hint="Click the clock to tick: the stored number counts 0, 1, 2, 3. Then click a stored bit in a LUT and tick again to see the count change."
      caption="Each part of a logic block pairs a LUT with a flip-flop. The LUT computes all the time from the current outputs; the flip-flop copies the LUT's answer only at the clock tick and holds it until the next one. Two pairs fed back on themselves make a 2-bit counter."
      illustrative="the clock is a button here; on a board it ticks millions of times a second. The block drawing shows one LUT and two flip-flops per row, as in an AMD 7-series slice."
      description={`Two look-up tables, each with 4 stored bits, feed two flip-flops. The flip-flops now hold q1 q0 = ${q[1]} ${q[0]}, which is ${counterValue(q)}. Both LUTs read address ${addr} and compute the next value ${next[1]} ${next[0]} = ${counterValue(next)}. ${isCounter ? 'The LUTs hold the counter: next q0 = NOT q0, next q1 = q1 XOR q0.' : 'The LUT bits have been changed from the counter.'} Values so far: ${history.join(', ')}.`}
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: narrow ? undefined : 680, margin: '0 auto' }} role="group" aria-label="Two LUT and flip-flop pairs wired as a counter">
          <KitStyle />

          {/* feedback buses: q0 and q1 back to every LUT's inputs */}
          {[0, 1].map((k) => (
            <g key={k}>
              <Wire points={[[FF_X + FF_W + 4, ROWS[k].ffY + 16], [OUT_X[k], ROWS[k].ffY + 16], [OUT_X[k], BUS[k].y], [BUS[k].x, BUS[k].y], [BUS[k].x, ROWS[1].lutY + 52 + k * 36]]} value={q[k]} width={2.2} />
              <text x={OUT_X[k] - 10} y={ROWS[k].ffY + 34} textAnchor="end" fontSize="13" fontWeight="800" fill={ui.ink}>
                q{k}
              </text>
              <ValueTag x={OUT_X[k] + 2} y={ROWS[k].ffY + 16} value={q[k]} size={16} />
            </g>
          ))}
          <text x={BUS[0].x - 6} y={BUS[0].y + 4} textAnchor="end" fontSize="11" fontWeight="700" fill={ui.ink2}>
            q0
          </text>
          <text x={BUS[1].x - 22} y={BUS[1].y + 4} textAnchor="end" fontSize="11" fontWeight="700" fill={ui.ink2}>
            q1
          </text>

          {ROWS.map((r, l) => {
            const lutH = 132;
            const rowY = (i) => r.lutY + 34 + i * 24;
            const pinA = r.lutY + 52;
            const pinB = r.lutY + 88;
            const outY = r.ffY + 16;
            return (
              <g key={l}>
                {/* taps from the buses */}
                <Wire points={[[BUS[0].x, pinA], [LUT_X, pinA]]} value={q[0]} width={2.2} />
                <Wire points={[[BUS[1].x, pinB], [LUT_X, pinB]]} value={q[1]} width={2.2} />
                {l === 0 && <Junction x={BUS[0].x} y={pinA} value={q[0]} />}
                {l === 0 && <Junction x={BUS[1].x} y={pinB} value={q[1]} />}

                {/* the LUT */}
                <rect x={LUT_X} y={r.lutY} width={LUT_W} height={lutH} rx="8" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
                <text x={LUT_X + 8} y={r.lutY + 17} fontSize="12" fontWeight="800" fill={ui.ink}>
                  LUT {l}
                </text>
                <text x={LUT_X + LUT_W - 8} y={r.lutY + 17} textAnchor="end" fontSize="11" fill={ui.ink2}>
                  {l === 0 ? 'next q0' : 'next q1'}
                </text>
                <text x={LUT_X + 6} y={pinA + 4} fontSize="10" fontWeight="700" fill={ui.ink2}>
                  a
                </text>
                <text x={LUT_X + 6} y={pinB + 4} fontSize="10" fontWeight="700" fill={ui.ink2}>
                  b
                </text>
                {luts[l].map((v, i) => {
                  const sel = i === addr;
                  const { a, b } = lut2Inputs(i);
                  return (
                    <g key={i}>
                      {sel && <rect x={LUT_X + 18} y={rowY(i) - 11} width={LUT_W - 24} height={22} rx="5" fill={ui.accent} opacity="0.2" />}
                      <text x={LUT_X + 46} y={rowY(i) + 4} textAnchor="middle" fontSize="11.5" fontWeight={sel ? 800 : 500} fill={sel ? ui.accent : ui.ink} className="fk-num">
                        {b} {a}
                      </text>
                      <InputSwitch x={LUT_X + 84} y={rowY(i)} size={18} value={v} name={`LUT ${l} stored bit for b = ${b}, a = ${a}`} onToggle={() => flipBit(l, i)} />
                    </g>
                  );
                })}
                <Wire points={[[LUT_X + LUT_W, outY], [FF_X, outY]]} value={next[l]} width={3} />
                <text x={(LUT_X + LUT_W + FF_X) / 2} y={outY - 8} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>
                  ready
                </text>

                {/* the flip-flop */}
                <rect x={FF_X} y={r.ffY} width={FF_W} height={64} rx="5" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
                <text x={FF_X + 6} y={outY + 4} fontSize="11" fontWeight="700" fill={ui.ink}>
                  D
                </text>
                <text x={FF_X + FF_W - 6} y={outY + 4} textAnchor="end" fontSize="11" fontWeight="700" fill={ui.ink}>
                  Q
                </text>
                <path d={`M${FF_X},${r.ffY + 42} L${FF_X + 9},${r.ffY + 48} L${FF_X},${r.ffY + 54}`} fill="none" stroke={ui.ink} strokeWidth="1.4" />
                <text x={FF_X + FF_W / 2} y={r.ffY + 80} textAnchor="middle" fontSize="10.5" fill={ui.ink2}>
                  flip-flop
                </text>
                <Wire points={[[FF_X + FF_W, outY], [FF_X + FF_W + 4, outY]]} value={q[l]} width={2.2} />
                <path d={`M${FF_X - 16},${r.ffY + 48} H${FF_X}`} stroke={ui.ink2} strokeWidth="1.6" />
              </g>
            );
          })}

          {/* the clock */}
          <path d={`M${FF_X - 16},${ROWS[0].ffY + 48} V${clockY} H${FF_X - 70}`} fill="none" stroke={ui.ink2} strokeWidth="1.6" />
          <ClickBox x={FF_X - 196} y={clockY - 20} w={126} h={40} label="Clock tick: the flip-flops copy the LUT outputs" onClick={tick} primary>
            <path d={`M${FF_X - 184},${clockY + 8} h10 v-16 h10 v16 h10`} fill="none" stroke="#fff" strokeWidth="2" />
            <text x={FF_X - 144} y={clockY + 5} fontSize="13" fontWeight="800" fill="#fff">
              clock tick
            </text>
          </ClickBox>
          <ClickBox x={FF_X + 30} y={clockY - 16} w={72} h={32} label="Clear the flip-flops to 0" onClick={reset}>
            <text x={FF_X + 66} y={clockY + 5} textAnchor="middle" fontSize="12" fontWeight="700" fill={ui.ink}>
              clear
            </text>
          </ClickBox>
          {!isCounter && (
            <ClickBox x={FF_X + 110} y={clockY - 16} w={92} h={32} label="Put the counter bits back in the LUTs" onClick={() => setLuts(COUNTER_LUTS)}>
              <text x={FF_X + 156} y={clockY + 5} textAnchor="middle" fontSize="12" fontWeight="700" fill={ui.ink}>
                restore
              </text>
            </ClickBox>
          )}

          {narrow ? null : <ClbInset x={CORE_W + 14} y={60} />}
        </svg>
      </div>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">
          Stored now (q1 q0): {q[1]} {q[0]} = {counterValue(q)}
        </p>
        <p>
          LUTs say next: <strong style={{ color: ui.accent }}>{next[1]} {next[0]} = {counterValue(next)}</strong>
        </p>
        <p>So far: {history.join(' → ')}</p>
        <p className="fk-panel__meta" style={{ color: isCounter ? ui.ok : ui.bad }}>
          {isCounter ? 'The LUT bits make a 2-bit counter.' : 'LUT bits changed: this is not a counter any more.'}
        </p>
      </div>
    </FigureFrame>
  );
}
