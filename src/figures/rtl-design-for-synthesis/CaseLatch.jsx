import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { signal, ui } from '../kit/theme.js';
import { CodeLine, CodePanel, LineStyle } from '../verilog-systemverilog-basics/hdlParts.jsx';
import { MONO } from '../verilog-systemverilog-basics/hdlStyle.js';
import { MUX_INPUTS, mux3Result, mux3Trace } from './rtlModel.js';

// A case on sel with and without its default arm, written as always_comb or always @*. The drawing
// shows the hardware, the strip replays the same sel history through the current version, and the
// panel quotes what Yosys printed for that exact code.

const START = [0, 1, 3, 2, 3];
const KEEP = 8;
const SEL_TEXT = ['00', '01', '10', '11'];
const IN_NAMES = ['a', 'b', 'c'];

export default function CaseLatch() {
  const [hasDefault, setHasDefault] = useState(false);
  const [comb, setComb] = useState(false);
  const [sels, setSels] = useState(START);
  const ys = mux3Trace(sels, hasDefault);
  const sel = sels[sels.length - 1];
  const y = ys[ys.length - 1];
  const res = mux3Result(hasDefault, comb);
  const holding = !hasDefault && sel === 3;
  const latch = !hasDefault;

  const step = () => setSels((s) => [...s, (s[s.length - 1] + 1) % 4].slice(-KEEP));
  const pick = (v) => setSels((s) => [...s, v].slice(-KEEP));

  // Geometry of the hardware drawing (viewBox 0 0 330 180).
  const MX = 120;
  const pinY = [38, 70, 102, 134];
  const muxTop = 22;
  const muxBot = latch ? 120 : 150;
  const muxOutY = (muxTop + muxBot) / 2;
  const LX = 200;
  const LY = muxOutY - 26;
  const outY = latch ? LY + 16 : muxOutY;
  const live = (i) => i === sel && !(latch && i === 3);
  const tone = res.verdict === 'ok' ? 'ok' : 'bad';

  return (
    <FigureFrame
      title="A case that misses a value builds latches"
      kind="interactive"
      hint="Click the default line to take it out or put it back, click line 1 to switch always_comb and always @*, and click sel to step it."
      caption="With no default arm, nothing sets y when sel is 11, so y must remember its old value: synthesis adds a latch for each of its 8 bits. always_comb turns that into an error you cannot miss."
      description={`Code: ${comb ? 'always_comb' : 'always @*'} with a case on sel: 00 gives a (${MUX_INPUTS.a}), 01 gives b (${MUX_INPUTS.b}), 10 gives c (${MUX_INPUTS.c})${hasDefault ? ", default gives 0" : ', and no default'}. ${hasDefault ? 'Hardware: a four-input multiplexer, no latch.' : 'Hardware: a three-input multiplexer into a latch that holds y when sel is 11.'} Now sel = ${SEL_TEXT[sel]} and y = ${y}. Yosys: ${res.message}${res.cells ? ` ${res.cells} cells.` : ''} Last values of sel and y: ${sels.map((s, i) => `${SEL_TEXT[s]} gives ${ys[i]}`).join(', ')}.`}
      controls={<Button onClick={() => setSels(START)}>Back to the start</Button>}
    >
      <LineStyle />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, padding: '10px 12px 0', alignItems: 'center' }}>
        <CodePanel label="An always block with a case statement; line 1 and the default line are buttons" title={hasDefault ? 'Every value of sel sets y' : 'sel = 11 sets nothing'} style={{ flex: '1 1 230px' }}>
          <CodeLine n={1} onClick={() => setComb((c) => !c)} note="click" label={`Line 1: ${comb ? 'always_comb' : 'always @*'}. Click to switch to ${comb ? 'always @*' : 'always_comb'}.`}>
            {comb ? 'always_comb begin' : 'always @* begin'}
          </CodeLine>
          <CodeLine n={2}>{'  case (sel)'}</CodeLine>
          {IN_NAMES.map((nm, i) => (
            <CodeLine key={nm} n={3 + i} active={sel === i}>
              {`    2'b${SEL_TEXT[i]}:   y = ${nm};`}
            </CodeLine>
          ))}
          <CodeLine
            n={6}
            struck={!hasDefault}
            onClick={() => setHasDefault((v) => !v)}
            note={hasDefault ? 'click to remove' : 'click to restore'}
            label={hasDefault ? "Line 6: default: y = '0. Click to take it out." : "Line 6, removed: default: y = '0. Click to put it back."}
          >
            {"    default: y = '0;"}
          </CodeLine>
          <CodeLine n={7}>{'  endcase'}</CodeLine>
          <CodeLine n={8}>end</CodeLine>
        </CodePanel>

        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <svg className="fk-svg" viewBox="0 0 330 180" role="group" aria-label={latch ? 'The hardware: a multiplexer into a latch' : 'The hardware: a four-input multiplexer'} style={{ maxWidth: 440 }}>
            {/* data inputs */}
            {[...IN_NAMES, hasDefault ? "'0" : null].map((nm, i) =>
              nm === null ? null : (
                <g key={i}>
                  <text x={8} y={pinY[i] + 4} fontSize="12" fontWeight="800" fill={ui.ink} style={{ fontFamily: MONO }}>
                    {nm}
                  </text>
                  <text x={30} y={pinY[i] + 4} fontSize="11" fill={ui.ink2} className="fk-num">
                    {i < 3 ? `= ${MUX_INPUTS[nm]}` : ''}
                  </text>
                  <line x1={64} y1={pinY[i]} x2={MX} y2={pinY[i]} stroke={live(i) ? ui.accent : ui.ink2} strokeWidth={live(i) ? 3 : 1.6} />
                </g>
              ),
            )}
            {/* multiplexer */}
            <path d={`M${MX},${muxTop - 8} L${MX + 34},${muxTop + 6} L${MX + 34},${muxBot - 6} L${MX},${muxBot + 8} Z`} fill="#fffaf0" stroke={ui.ink} strokeWidth="1.7" />
            {(hasDefault ? [0, 1, 2, 3] : [0, 1, 2]).map((i) => (
              <text key={i} x={MX + 4} y={pinY[i] + 3.5} fontSize="9" fontWeight={live(i) ? 800 : 400} fill={live(i) ? ui.accent : ui.ink2} className="fk-num">
                {SEL_TEXT[i]}
              </text>
            ))}
            <text x={MX + 17} y={10} textAnchor="middle" fontSize="10" fontWeight="700" fill={ui.ink2}>
              mux
            </text>
            {/* sel switch */}
            <g
              role="button"
              tabIndex={0}
              aria-label={`sel, now ${SEL_TEXT[sel]}. Click to step to ${SEL_TEXT[(sel + 1) % 4]}.`}
              onClick={step}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  step();
                }
              }}
              className="lg-click"
              style={{ cursor: 'pointer' }}
            >
              <line x1={MX + 17} y1={muxBot + 2} x2={MX + 17} y2={164} stroke={ui.ink2} strokeWidth="1.6" />
              <rect x={MX - 6} y={152} width={46} height={24} rx="6" fill={ui.accent} opacity="0.16" />
              <rect x={MX - 3} y={155} width={40} height={18} rx="5" fill="#fff" stroke={ui.accent} strokeWidth="2" />
              <text x={MX + 17} y={168} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink} className="fk-num">
                {SEL_TEXT[sel]}
              </text>
              <text x={MX - 10} y={168} textAnchor="end" fontSize="12" fontWeight="800" fill={ui.ink} style={{ fontFamily: MONO }}>
                sel
              </text>
            </g>
            {latch ? (
              <g opacity={res.verdict === 'error' ? 0.45 : 1}>
                <line x1={MX + 34} y1={muxOutY} x2={LX} y2={LY + 16} stroke={ui.ink2} strokeWidth="1.6" />
                <rect x={LX} y={LY} width={56} height={56} rx="4" fill="#fff3f0" stroke={ui.bad} strokeWidth={holding ? 3 : 2} />
                <text x={LX + 6} y={LY + 20} fontSize="11" fontWeight="700" fill={ui.ink2}>
                  D
                </text>
                <text x={LX + 50} y={LY + 20} textAnchor="end" fontSize="11" fontWeight="700" fill={ui.ink2}>
                  Q
                </text>
                <text x={LX + 28} y={LY + 51} textAnchor="middle" fontSize="10" fontWeight="700" fill={ui.ink2}>
                  en
                </text>
                <text x={LX + 28} y={LY - 8} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.bad}>
                  8 latches
                </text>
                {/* enable: open unless sel = 11 */}
                <line x1={MX + 37} y1={164} x2={LX - 6} y2={164} stroke={ui.ink2} strokeWidth="1.4" />
                <line x1={LX + 28} y1={153} x2={LX + 28} y2={LY + 56} stroke={holding ? signal.low : signal.high} strokeWidth="2" />
                <rect x={LX - 6} y={153} width={68} height={22} rx="5" fill="#fffaf0" stroke={ui.ink2} strokeWidth="1.4" />
                <text x={LX + 28} y={168} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ink} style={{ fontFamily: MONO }}>
                  sel ≠ 11
                </text>
              </g>
            ) : (
              <line x1={MX + 34} y1={muxOutY} x2={262} y2={muxOutY} stroke={ui.accent} strokeWidth="3" />
            )}
            {latch && <line x1={LX + 56} y1={outY} x2={262} y2={outY} stroke={holding ? ui.bad : ui.accent} strokeWidth="3" />}
            <rect x={264} y={outY - 13} width={52} height={26} rx="6" fill={holding ? ui.bad : ui.accent} />
            <text x={290} y={outY + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff" className="fk-num">
              {y}
            </text>
            <text x={290} y={outY - 19} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink} style={{ fontFamily: MONO }}>
              y
            </text>
            {holding && (
              <text x={290} y={outY + 30} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.bad}>
                held
              </text>
            )}
            {res.verdict === 'error' && (
              <text x={326} y={14} textAnchor="end" fontSize="11" fontWeight="800" fill={ui.bad}>
                not built: Yosys stops
              </text>
            )}
          </svg>
        </div>
      </div>

      <div className={`fk-panel fk-panel--${tone}`} aria-live="polite">
        <p className="fk-panel__title">
          {res.verdict === 'ok' ? 'Yosys: plain logic, no latch' : res.verdict === 'latch' ? 'Yosys: a warning, then 8 latches' : 'Yosys: an error, no netlist'}
        </p>
        <p style={{ fontFamily: MONO, fontSize: 12.5, overflowWrap: 'anywhere' }}>{res.message}</p>
        {res.cells && (
          <p>
            <strong className="fk-num">{res.cells} cells:</strong>{' '}
            {res.list.map(([n, c]) => (
              <span key={n} style={{ whiteSpace: 'nowrap', marginRight: 10, color: n.includes('LATCH') ? ui.bad : undefined, fontWeight: n.includes('LATCH') ? 800 : 400 }}>
                <span className="fk-num">{c}</span> <code>{n}</code>
              </span>
            ))}
          </p>
        )}
        {res.verdict === 'error' && <p>always_comb promised plain logic, so Yosys refuses to add the latch. Verilator reports the same line as LATCH.</p>}
      </div>

      <div role="group" aria-label="The last values of sel, and y for the current code" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', padding: '6px 12px 2px', fontSize: 12 }}>
        <span style={{ fontWeight: 800, color: ui.ink2, marginRight: 4 }}>sel, then y:</span>
        {sels.map((s, i) => {
          const held = !hasDefault && s === 3;
          return (
            <button
              key={i}
              type="button"
              className="fk-btn"
              onClick={() => pick(s)}
              aria-label={`sel ${SEL_TEXT[s]} gave y = ${ys[i]}${held ? ', held' : ''}. Click to apply sel ${SEL_TEXT[s]} again.`}
              style={{ minWidth: 0, padding: '2px 7px', fontFamily: MONO, borderColor: held ? ui.bad : undefined, color: held ? ui.bad : undefined, opacity: i === sels.length - 1 ? 1 : 0.75 }}
            >
              {SEL_TEXT[s]}→<span className="fk-num">{ys[i]}</span>
            </button>
          );
        })}
      </div>
    </FigureFrame>
  );
}
