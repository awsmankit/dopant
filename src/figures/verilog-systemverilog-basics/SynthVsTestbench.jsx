import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { KitStyle, WaveStrip } from '../logic/circuitKit.jsx';
import { AndOrDrawing, CodeLine, CodePanel, LineStyle } from './hdlParts.jsx';
import { CODE_BG, MONO } from './hdlStyle.js';
import { DESIGN_FILE, runTestbench, SYNTH_LINES, TB_FILE } from './hdlModel.js';

// A design file and its testbench. Clicking a line reveals whether a synthesis tool can build it and
// outlines where it lives in the drawing: in the chip, or only in the simulator around it.

const KIND = {
  hw: { badge: 'chip', title: 'Becomes hardware', tone: 'fk-panel--ok', color: '#7fd19b' },
  place: { badge: 'chip', title: 'Places the design in the test', tone: 'fk-panel--ok', color: '#7fd19b' },
  sim: { badge: 'sim', title: 'Simulator only', tone: 'fk-panel--bad', color: '#f3a49a' },
};

const tb = runTestbench();
const waveOf = (key) => tb.timeline.map((p) => ({ time: p.t, value: p[key] }));
const WAVES = ['a', 'b', 'c', 'y'].map((k) => ({ label: k, wave: waveOf(k) }));
const FINAL = tb.timeline[tb.timeline.length - 1];

export default function SynthVsTestbench() {
  const [sel, setSel] = useState(12); // #10 a = 1; b = 1;
  const [seen, setSeen] = useState(() => new Set([12]));
  const line = SYNTH_LINES[sel];
  const k = KIND[line.kind];
  const pick = (i) => {
    setSel(i);
    setSeen((s) => new Set(s).add(i));
  };
  const target = line.target;
  const ring = (on) => (on ? { stroke: ui.accent, strokeWidth: 3 } : { stroke: ui.ink2, strokeWidth: 1.4 });

  const files = [DESIGN_FILE, TB_FILE];
  return (
    <FigureFrame
      title="Design code and testbench code"
      kind="interactive"
      hint="Click each line to find out whether a synthesis tool can turn it into hardware."
      caption="Both files are Verilog, but only the design becomes a chip. The testbench wraps a copy of the design, sets its inputs, waits with #10 and prints with $display: things only a simulator can do."
      description={`The design and_or.v: module and_or with inputs a, b, c, output y and assign y = (a & b) | c, all of which becomes hardware. The testbench and_or_tb.v has no pins; it places the design as dut, sets a, b, c to 0 at time 0, sets a and b to 1 at time 10, prints ${tb.printed} at time ${tb.printedAt} and finishes. Only the simulator runs it. Selected line: ${line.code.trim()}: ${k.title}. ${line.text}`}
      controls={
        <>
          <Readout label="Lines sorted" value={`${seen.size} of ${SYNTH_LINES.length}`} />
          <Button onClick={() => setSeen(new Set(SYNTH_LINES.map((_, i) => i)))}>Show them all</Button>
        </>
      }
    >
      <LineStyle />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, padding: '10px 12px 0', alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 300px', minWidth: 0, display: 'grid', gap: 8 }}>
          {files.map((f) => (
            <CodePanel key={f} title={f} label={`${f}; each line is a button`}>
              {SYNTH_LINES.map((l, i) =>
                l.file === f ? (
                  <CodeLine
                    key={i}
                    active={i === sel}
                    onClick={() => pick(i)}
                    label={`${l.code.trim()}. ${seen.has(i) ? KIND[l.kind].title : 'Not sorted yet'}. Show where it goes.`}
                    note={seen.has(i) ? KIND[l.kind].badge : '?'}
                    noteTone={seen.has(i) ? KIND[l.kind].color : '#a8927a'}
                  >
                    {l.code}
                  </CodeLine>
                ) : null,
              )}
            </CodePanel>
          ))}
        </div>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <svg className="fk-svg" viewBox="0 0 400 312" role="group" aria-label="The testbench around the design" style={{ maxWidth: 480 }}>
            <KitStyle />
            <rect x={6} y={22} width={388} height={284} rx="12" fill="#f6e4c6" strokeDasharray="7 5" {...ring(target === 'sim')} />
            <text x={16} y={16} fontSize="12" fontWeight="800" fill={target === 'sim' ? ui.accent : ui.ink2}>
              and_or_tb: runs only in a simulator
            </text>
            {/* the design inside the testbench */}
            <g transform="translate(50 30) scale(0.95)">
              <AndOrDrawing inp={FINAL} box="dut: and_or" hl={new Set(target === 'chip' ? ['box'] : target === 'gates' ? ['and', 'or'] : [])} />
            </g>
            <text x={322} y={60} fontSize="11.5" fontWeight="800" fill={ui.ok}>
              becomes
            </text>
            <text x={322} y={74} fontSize="11.5" fontWeight="800" fill={ui.ok}>
              a chip
            </text>
            {/* stimulus timeline */}
            <rect x={14} y={170} width={246} height={128} rx="8" fill="#fffaf0" {...ring(target === 'wave')} />
            <text x={22} y={186} fontSize="11" fontWeight="800" fill={target === 'wave' ? ui.accent : ui.ink2}>
              simulated time
            </text>
            <WaveStrip rows={WAVES} t0={0} t1={tb.end} x0={18} x1={248} y0={194} rowH={21} traceH={11} labelW={26} tick={10} tickLabel={(t) => `t=${t}`} />
            {/* console */}
            <rect x={270} y={170} width={116} height={128} rx="8" fill={CODE_BG} {...ring(target === 'console')} />
            <text x={278} y={188} fontSize="11" fontWeight="800" fill={target === 'console' ? '#ffb27a' : '#e8c9a0'}>
              simulator window
            </text>
            <text x={278} y={216} fontSize="12.5" fill="#fbeed6" style={{ fontFamily: MONO }}>
              {tb.printed}
            </text>
            <text x={278} y={236} fontSize="10.5" fill="#a8927a" style={{ fontFamily: MONO }}>
              at t={tb.printedAt}
            </text>
          </svg>
        </div>
      </div>
      <div className={`fk-panel ${k.tone}`} aria-live="polite">
        <p className="fk-panel__title">
          {k.title}: <span style={{ fontFamily: MONO, fontWeight: 700 }}>{line.code.trim()}</span>
        </p>
        <p>{line.text}</p>
      </div>
    </FigureFrame>
  );
}
