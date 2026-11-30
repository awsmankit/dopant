import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { Gate, InputSwitch, Junction, KitStyle, LevelLegend, ValueTag, WaveStrip, Wire } from '../logic/circuitKit.jsx';
import { gatePins } from '../logic/circuitGeom.js';
import { useWidth } from '../logic/circuitHooks.js';
import { CodeLine, CodePanel, FlipFlopBox, LineStyle } from './hdlParts.jsx';
import { MONO } from './hdlStyle.js';
import { ALWAYS_LINES, ALWAYS_START, alwaysOutputs, alwaysStep, alwaysTrace } from './hdlModel.js';

// The same expression, a & b, written three ways. Two become a plain AND gate that follows the inputs
// at once; the clocked one becomes an AND gate feeding a flip-flop that changes only at a clock edge.
// The learner clicks a and b, and the clock, in the drawing; a waveform keeps the recent history.

const KEEP = 10; // actions kept in the waveform
const ROWS = [50, 112, 174]; // centre line of each row
const G = { x: 112, w: 38, h: 32 };
const FF = { x: 196, w: 50, h: 52 };
const BUS_A = 72;
const BUS_B = 86;
const CLK = { x: 136, y: 236 };

export default function AlwaysBlocks() {
  const [hist, setHist] = useState({ base: ALWAYS_START, events: [] });
  const [sel, setSel] = useState(4);
  const [pulse, setPulse] = useState(0);
  const [wrapRef, width] = useWidth();
  const narrow = width < 480;
  const { waves, end, states } = alwaysTrace(hist.events, hist.base);
  const s = states[states.length - 1];
  const out = alwaysOutputs(s);
  const line = ALWAYS_LINES[sel];
  const rowsOn = new Set(line.rows);

  const act = (ev) => {
    setHist((h) => {
      const events = [...h.events, ev];
      if (events.length <= KEEP) return { base: h.base, events };
      return { base: alwaysStep(h.base, events[0]), events: events.slice(1) };
    });
    if (ev === 'edge') setPulse((p) => p + 1);
  };
  const onKey = (fn) => (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };

  const gate = (cy) => ({ ...G, y: cy - G.h / 2 });
  const pins = ROWS.map((cy) => gatePins('AND', G.x, cy - G.h / 2, G.w, G.h));
  const ffY = ROWS[2] - 13;
  const vals = [out.y1, out.y2];
  const rowLabel = ['assign', 'always @*', 'always @(posedge clk)'];

  const waveRows = [
    { label: 'a', wave: waves.a },
    { label: 'b', wave: waves.b },
    { label: 'clk', wave: waves.clk },
    { label: 'y1', wave: waves.y1 },
    { label: 'y2', wave: waves.y2 },
    { label: 'q', wave: waves.q },
  ];
  const hlWave = [...line.rows.map((r) => 2 + r)];

  return (
    <FigureFrame
      title="Logic now, or at the clock edge"
      kind="interactive"
      hint="Click a and b to 1, then click the clk pulse. Only q waits for the clock. Click a line of code to find its hardware."
      caption="assign and always @* both build a gate that follows its inputs at once. always @(posedge clk) builds a flip-flop: q changes only at the rising edge of the clock, and holds its value in between."
      illustrative="q starts at 0; a real flip-flop without a reset powers up at an unknown value, which a simulator shows as X."
      description={`Inputs a = ${s.a}, b = ${s.b}. assign y1 = a & b gives y1 = ${out.y1}. always @* y2 = a & b gives y2 = ${out.y2}. always @(posedge clk) q <= a & b is a flip-flop holding q = ${out.q}, the value a & b had at the last clock edge. Selected line: ${line.code}. ${line.text}`}
      controls={
        <>
          {narrow && (
            <>
              <Button onClick={() => act('a')} aria-label={`Input a, now ${s.a}. Flip it.`}>a = {s.a}</Button>
              <Button onClick={() => act('b')} aria-label={`Input b, now ${s.b}. Flip it.`}>b = {s.b}</Button>
              <Button primary onClick={() => act('edge')}>Clock edge</Button>
            </>
          )}
          <Button onClick={() => setHist({ base: s, events: [] })}>Clear the waveform</Button>
        </>
      }
    >
      <LineStyle />
      <div ref={wrapRef} style={{ display: 'flex', flexWrap: 'wrap', gap: 14, padding: '10px 12px 0', alignItems: 'center' }}>
        <CodePanel label="Three ways to write a AND b; each line is a button" title="Same a & b, three ways" style={{ flex: '1 1 250px' }}>
          {ALWAYS_LINES.map((l, i) => (
            <CodeLine key={i} n={i + 1} active={i === sel} onClick={() => setSel(i)} label={`Line ${i + 1}: ${l.code} Show its hardware.`}>
              {l.code}
            </CodeLine>
          ))}
        </CodePanel>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <svg className="fk-svg" viewBox="0 0 400 266" role="group" aria-label="The hardware of the three lines" style={{ maxWidth: 480 }}>
            <KitStyle />
            {ROWS.map((cy, r) =>
              rowsOn.has(r + 1) ? <rect key={r} x={96} y={cy - 30} width={300} height={r === 2 ? 66 : 54} rx="8" fill={ui.accent} opacity="0.1" stroke={ui.accent} strokeWidth="1.5" /> : null,
            )}
            {/* input buses */}
            <Wire points={[[40, 24], [BUS_A, 24], [BUS_A, pins[2].ins[0][1]]]} value={s.a} />
            <Wire points={[[40, 70], [BUS_B, 70], [BUS_B, pins[2].ins[1][1]]]} value={s.b} />
            {pins.map((p, r) => (
              <g key={r}>
                <Wire points={[[BUS_A, p.ins[0][1]], p.ins[0]]} value={s.a} />
                <Wire points={[[BUS_B, p.ins[1][1]], p.ins[1]]} value={s.b} />
                {r < 2 && <Junction x={BUS_A} y={p.ins[0][1]} value={s.a} />}
                {r < 2 && <Junction x={BUS_B} y={p.ins[1][1]} value={s.b} />}
                <Gate type="AND" {...gate(ROWS[r])} value={s.a & s.b} highlight={rowsOn.has(r + 1)} />
              </g>
            ))}
            {/* rows 1 and 2: straight to the output */}
            {[0, 1].map((r) => (
              <g key={`o${r}`}>
                <Wire points={[pins[r].out, [330, ROWS[r]]]} value={vals[r]} />
                <ValueTag x={346} y={ROWS[r]} value={vals[r]} size={18} />
                <text x={370} y={ROWS[r] + 5} fontSize="13" fontWeight="800" fill={ui.ink} style={{ fontFamily: MONO }}>
                  y{r + 1}
                </text>
              </g>
            ))}
            {/* row 3: AND gate, flip-flop, q */}
            <Wire points={[pins[2].out, [FF.x, ROWS[2]]]} value={s.a & s.b} />
            <FlipFlopBox x={FF.x} y={ffY} w={FF.w} h={FF.h} highlight={rowsOn.has(3)} />
            <Wire points={[[FF.x + FF.w, ROWS[2]], [330, ROWS[2]]]} value={out.q} />
            <ValueTag x={346} y={ROWS[2]} value={out.q} size={18} />
            <text x={370} y={ROWS[2] + 5} fontSize="13" fontWeight="800" fill={ui.ink} style={{ fontFamily: MONO }}>
              q
            </text>
            {ROWS.map((cy, r) => (
              <text key={`l${r}`} x={r === 2 ? 392 : 324} y={r === 2 ? cy - 20 : cy - 10} textAnchor="end" fontSize="11" fill={ui.ink2} style={{ fontFamily: MONO }}>
                {rowLabel[r]}
              </text>
            ))}
            {/* the clock: a clickable pulse */}
            <Wire points={[[CLK.x + 30, CLK.y], [FF.x - 12, CLK.y], [FF.x - 12, ffY + FF.h - 12], [FF.x, ffY + FF.h - 12]]} value={0} />
            <g
              className="lg-click"
              role="button"
              tabIndex={0}
              aria-label={`Clock: make one rising edge. q is now ${out.q}.`}
              onClick={() => act('edge')}
              onKeyDown={onKey(() => act('edge'))}
            >
              <rect x={CLK.x - 30} y={CLK.y - 20} width={62} height={40} rx="8" fill={ui.accent} opacity="0.16" />
              <rect className="lg-click__hover" x={CLK.x - 30} y={CLK.y - 20} width={62} height={40} rx="8" fill={ui.accent} opacity="0" />
              <rect className="lg-click__focus" x={CLK.x - 33} y={CLK.y - 23} width={68} height={46} rx="9" fill="none" stroke={ui.accent} strokeWidth="2.5" />
              <path
                key={pulse}
                d={`M${CLK.x - 22},${CLK.y + 8} h12 v-16 h16 v16 h12`}
                fill="none"
                stroke={ui.accent}
                strokeWidth="2.6"
                strokeLinejoin="round"
                style={{ animation: pulse ? 'hdl-flash 500ms ease-out' : 'none' }}
              />
              <text x={CLK.x - 38} y={CLK.y + 5} textAnchor="end" fontSize="13" fontWeight="800" fill={ui.ink} style={{ fontFamily: MONO }}>
                clk
              </text>
            </g>
            <text x={CLK.x - 64} y={CLK.y + 24} fontSize="10.5" fill={ui.ink2}>
              click for a rising edge
            </text>
            <style>{'@keyframes hdl-flash { from { stroke-width: 6; } to { stroke-width: 2.6; } } @media (prefers-reduced-motion: reduce) { .lg-click path { animation: none !important; } }'}</style>
            <InputSwitch x={28} y={24} size={22} value={s.a} label="a" name="Input a" onToggle={() => act('a')} />
            <InputSwitch x={28} y={70} size={22} value={s.b} label="b" name="Input b" onToggle={() => act('b')} />
          </svg>
        </div>
      </div>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">
          Line {sel + 1}: {line.title}
        </p>
        <p>{line.text}</p>
      </div>
      <svg className="fk-svg" viewBox="0 0 400 214" role="img" aria-label={`Waveform of the last ${hist.events.length} actions: y1 and y2 change with a and b, q changes only at clock edges.`} style={{ marginTop: 4, maxWidth: 620, display: 'block', marginInline: 'auto' }}>
        <text x={8} y={16} fontSize="12" fontWeight="800" fill={ui.ink}>
          What happened, oldest on the left
        </text>
        <LevelLegend x={256} y={16} />
        <WaveStrip rows={waveRows} t0={0} t1={Math.max(end, 8)} x0={8} x1={392} y0={30} rowH={29} traceH={15} labelW={40} tick={2} highlightRows={hlWave} />
      </svg>
    </FigureFrame>
  );
}
