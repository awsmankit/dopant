import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { signal, ui } from '../kit/theme.js';
import { InputSwitch, KitStyle } from '../logic/circuitKit.jsx';
import { MONO } from '../verilog-systemverilog-basics/hdlStyle.js';
import { FSM_ENCODINGS, FSM_STATES, FSM_YOSYS, fsmNext, fsmOutputs } from './rtlModel.js';

// The tile controller: click inputs and the clock to walk the states, click the state register to
// see the state as the 2-bit code you wrote or as the one-hot code Yosys chose. The panel gives the
// cell counts Yosys printed for each encoding.

const POS = { IDLE: [70, 58], LOAD: [270, 58], RUN: [270, 168], STORE: [70, 168] };
const R = 30;
const EDGES = [
  { from: 'IDLE', to: 'LOAD', cond: 'start', lx: 170, ly: 42 },
  { from: 'LOAD', to: 'RUN', cond: 'loaded', lx: 312, ly: 117 },
  { from: 'RUN', to: 'STORE', cond: 'last', lx: 170, ly: 194 },
  { from: 'STORE', to: 'IDLE', cond: 'always', lx: 28, ly: 117 },
];

function arrow(from, to) {
  const [x1, y1] = POS[from];
  const [x2, y2] = POS[to];
  const d = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / d;
  const uy = (y2 - y1) / d;
  return { x1: x1 + ux * (R + 2), y1: y1 + uy * (R + 2), x2: x2 - ux * (R + 8), y2: y2 - uy * (R + 8) };
}

export default function FsmEncoding() {
  const [state, setState] = useState('IDLE');
  const [inp, setInp] = useState({ start: 0, loaded: 0, last: 0 });
  const [enc, setEnc] = useState('binary');
  const next = fsmNext(state, inp);
  const out = fsmOutputs(state);
  const code = FSM_ENCODINGS[enc].codes[FSM_STATES.indexOf(state)];
  const y = FSM_YOSYS[enc];
  const flip = (k) => setInp((v) => ({ ...v, [k]: v[k] ? 0 : 1 }));
  const clock = () => setState(next);
  const switchEnc = () => setEnc((e) => (e === 'binary' ? 'onehot' : 'binary'));
  const keyAct = (fn) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };

  return (
    <FigureFrame
      title="You name the states; the tool picks the bits"
      kind="interactive"
      hint="Set the inputs and click the clock to move through the states; click the state register to see the code Yosys chose."
      caption="The RTL names four states in a 2-bit enum. Yosys recognised the state machine and, left to itself, re-coded it one-hot: four flip-flops, one per state, so two of the outputs come straight from a flip-flop."
      description={`State ${state}, next state at the clock edge ${next}. Inputs start ${inp.start}, loaded ${inp.loaded}, last ${inp.last}. Outputs load_en ${out.load_en}, run_en ${out.run_en}, store_en ${out.store_en}. State register in ${FSM_ENCODINGS[enc].label}: ${code}. Yosys built ${y.flops} flip-flops and ${y.gates} gates (${y.cells} cells) for this encoding.`}
      controls={<Button onClick={() => { setState('IDLE'); setInp({ start: 0, loaded: 0, last: 0 }); }}>Reset to IDLE</Button>}
    >
      <svg className="fk-svg" viewBox="0 0 340 330" role="group" aria-label="State diagram, inputs, clock and state register" style={{ maxWidth: 520, margin: '0 auto' }}>
        <KitStyle />
        <defs>
          <marker id="fsm-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 Z" fill={ui.ink2} />
          </marker>
          <marker id="fsm-arrow-hot" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 Z" fill={ui.accent} />
          </marker>
        </defs>
        {EDGES.map((e) => {
          const a = arrow(e.from, e.to);
          const hot = e.from === state && next === e.to;
          return (
            <g key={e.from}>
              <line {...a} stroke={hot ? ui.accent : ui.ink2} strokeWidth={hot ? 3 : 1.6} markerEnd={`url(#${hot ? 'fsm-arrow-hot' : 'fsm-arrow'})`} />
              <text x={e.lx} y={e.ly} textAnchor="middle" fontSize="12" fontWeight="700" fill={hot ? ui.accent : ui.ink2} style={{ fontFamily: MONO }}>
                {e.cond}
              </text>
            </g>
          );
        })}
        {FSM_STATES.map((s, i) => {
          const [cx, cy] = POS[s];
          const on = s === state;
          return (
            <g key={s}>
              <circle cx={cx} cy={cy} r={R} fill={on ? ui.accent : '#fffaf0'} stroke={on ? ui.accent : ui.ink} strokeWidth="2" />
              <text x={cx} y={cy + 1} textAnchor="middle" fontSize="12" fontWeight="800" fill={on ? '#fff' : ui.ink}>
                {s}
              </text>
              <text x={cx} y={cy + 15} textAnchor="middle" fontSize="10" fill={on ? '#fff' : ui.ink2} className="fk-num">
                {FSM_ENCODINGS[enc].codes[i]}
              </text>
            </g>
          );
        })}
        <text x={170} y={117} textAnchor="middle" fontSize="11" fill={ui.ink2}>
          {next === state ? `stays in ${state} at the next edge` : `next edge: ${next}`}
        </text>

        {/* inputs and the clock */}
        {['start', 'loaded', 'last'].map((k, i) => (
          <InputSwitch key={k} x={66 + i * 92} y={238} size={22} value={inp[k]} label={k} labelSide="top" name={`Input ${k}`} onToggle={() => flip(k)} />
        ))}
        <g role="button" tabIndex={0} aria-label={`Clock edge: move from ${state} to ${next}`} onClick={clock} onKeyDown={keyAct(clock)} style={{ cursor: 'pointer' }}>
          <rect x={286} y={222} width={48} height={32} rx="7" fill="#fff" stroke={ui.accent} strokeWidth="2" />
          <path d="M296,246 h8 v-16 h8 v16 h8" fill="none" stroke={ui.ink} strokeWidth="1.8" />
          <text x={310} y={216} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink}>
            clk
          </text>
        </g>

        {/* the state register, clickable to switch encoding */}
        <g role="button" tabIndex={0} aria-label={`State register, ${FSM_ENCODINGS[enc].label}, holds ${code}. Click to switch encoding.`} onClick={switchEnc} onKeyDown={keyAct(switchEnc)} style={{ cursor: 'pointer' }}>
          <rect x={8} y={272} width={150} height={50} rx="8" fill="#fff" stroke={ui.accent} strokeWidth="2" strokeDasharray="5 3" />
          <text x={83} y={287} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={ui.ink2}>
            {enc === 'binary' ? 'state: as written' : "state: Yosys's one-hot"}
          </text>
          {[...code].map((b, i) => {
            const w = 26;
            const x0 = 83 - (code.length * w) / 2 + i * w;
            return (
              <g key={i}>
                <rect x={x0 + 2} y={292} width={w - 4} height={24} rx="4" fill={b === '1' ? signal.high : signal.low} />
                <text x={x0 + w / 2} y={309} textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff" className="fk-num">
                  {b}
                </text>
              </g>
            );
          })}
        </g>
        {['load_en', 'run_en', 'store_en'].map((k, i) => (
          <g key={k}>
            <rect x={168 + i * 57} y={292} width={54} height={24} rx="5" fill={out[k] ? signal.high : '#fffaf0'} stroke={out[k] ? signal.high : ui.ink2} strokeWidth="1.4" />
            <text x={195 + i * 57} y={308} textAnchor="middle" fontSize="9.5" fontWeight="800" fill={out[k] ? '#fff' : ui.ink2} style={{ fontFamily: MONO }}>
              {k}
            </text>
          </g>
        ))}
        <text x={254} y={286} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={ui.ink2}>
          outputs
        </text>
      </svg>

      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">
          {FSM_ENCODINGS[enc].label}: {y.flops} flip-flops + {y.gates} gates = {y.cells} cells
        </p>
        <p>
          {enc === 'binary'
            ? 'Two bits are enough for four states, but every output needs a gate to decode the state. Kept by marking state with (* fsm_encoding = "binary" *).'
            : 'Plain synth chose this by itself; its log says: mapping auto encoding to `one-hot` for this FSM. One flip-flop per state; load_en and run_en are flip-flop outputs, with no decoding in front.'}
        </p>
      </div>
    </FigureFrame>
  );
}
