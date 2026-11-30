import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { signal, ui } from '../kit/theme.js';
import { KitStyle } from '../logic/circuitKit.jsx';
import { AndOrDrawing, CodeLine, CodePanel, LineStyle } from './hdlParts.jsx';
import { AND_OR_SIZE, MONO } from './hdlStyle.js';
import { andOr, ORDER_LINES, runCPass, START_ORDER, swapOrder } from './hdlModel.js';

// The same two statements as Arduino C and as Verilog. Clicking a line swaps the two lines in both.
// Clicking an input runs one pass of loop() in C, while the circuit simply shows its new value.

const START = { a: 0, b: 0, c: 0 };
const vtxt = (v) => (v ? '1' : '0');

export default function CodeOrder() {
  const [order, setOrder] = useState(START_ORDER);
  const [inp, setInp] = useState(START);
  const [pass, setPass] = useState(() => runCPass(START_ORDER, START, { x: 0, y: 0 }));
  const [passes, setPasses] = useState(1);
  const hw = andOr(inp);
  const agree = pass.y === hw.y;
  const swapped = order[0] !== 'x';

  const toggle = (n) => {
    const next = { ...inp, [n]: 1 - inp[n] };
    setInp(next);
    setPass(runCPass(order, next, pass));
    setPasses(1);
  };
  const swap = () => setOrder(swapOrder(order));
  const again = () => {
    setPass(runCPass(order, inp, pass));
    setPasses((p) => p + 1);
  };
  const reset = () => {
    setOrder(START_ORDER);
    setInp(START);
    setPass(runCPass(START_ORDER, START, { x: 0, y: 0 }));
    setPasses(1);
  };

  const stepOf = (id) => pass.steps.find((s) => s.id === id);
  const verdict = agree
    ? swapped
      ? `Both say y = ${hw.y}. With the lines swapped, C is wrong only in the pass right after x changes: change a or b to see it.`
      : `Both say y = ${hw.y}. In this order C computes x first, so y uses the new x.`
    : `C says y = ${pass.y} after this pass of loop(): y = x | c ran first and used the old x. The circuit already shows y = ${hw.y}. Run loop() again and C catches up.`;

  return (
    <FigureFrame
      title="Code runs in order, hardware runs at once"
      kind="interactive"
      hint="Click either line to swap the two lines, then click a and b to 1 and compare the two answers for y."
      caption="Arduino C runs one line after another, so the order of the lines is part of the program. The Verilog lines describe two gates that are always working; their order on the page changes nothing."
      illustrative="each click on an input runs exactly one pass of loop(); a real Arduino repeats loop() thousands of times a second, and real gates take a few billionths of a second to react."
      description={`Lines in the order ${order.map((id) => ORDER_LINES[id].c).join(' then ')}. Inputs a = ${inp.a}, b = ${inp.b}, c = ${inp.c}. After ${passes === 1 ? 'one pass' : `${passes} passes`} of loop() the C program has x = ${pass.x} and y = ${pass.y}. The Verilog circuit, an AND gate feeding an OR gate, gives x = ${hw.x} and y = ${hw.y}. ${verdict}`}
      controls={
        <>
          <Button onClick={again}>Run loop() again</Button>
          <Button onClick={reset}>Reset</Button>
        </>
      }
    >
      <LineStyle />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, padding: '10px 12px 0', alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 250px', minWidth: 0 }}>
          <CodePanel label="Arduino C: two lines inside loop()" title="Arduino C: one line, then the next">
            <CodeLine dim>void loop() {'{'}</CodeLine>
            {order.map((id, i) => (
              <CodeLine
                key={id}
                n={i + 1}
                onClick={swap}
                label={`Line ${i + 1}: ${ORDER_LINES[id].c} Click to swap the two lines.`}
                note={`${id} = ${vtxt(stepOf(id)[id])}`}
              >
                {`  ${ORDER_LINES[id].c}`}
              </CodeLine>
            ))}
            <CodeLine dim>{'}'}</CodeLine>
          </CodePanel>
          <p style={{ margin: '6px 2px 0', fontSize: 13, color: ui.ink2 }}>
            <span style={{ fontFamily: MONO }}>&amp;</span> means AND, <span style={{ fontFamily: MONO }}>|</span> means OR. Each line runs after the one above it.
          </p>
          <div className={`fk-readout${agree ? '' : ' fk-readout--bad'}`} style={{ marginTop: 6 }}>
            <span className="fk-readout__label">C: y after {passes === 1 ? 'this pass' : `${passes} passes`}</span>
            <span className="fk-readout__value fk-num" style={{ color: agree ? signal.high : ui.bad }}>{pass.y}</span>
          </div>
        </div>
        <div style={{ flex: '1 1 270px', minWidth: 0 }}>
          <CodePanel label="Verilog: the same two lines as assign statements" title="Verilog: two gates, always on">
            {order.map((id, i) => (
              <CodeLine key={id} n={i + 1} onClick={swap} label={`Line ${i + 1}: ${ORDER_LINES[id].v} Click to swap the two lines.`}>
                {ORDER_LINES[id].v}
              </CodeLine>
            ))}
          </CodePanel>
          <svg className="fk-svg" viewBox={`0 0 ${AND_OR_SIZE.w + 6} ${AND_OR_SIZE.h}`} role="group" aria-label="The circuit both Verilog orders describe" style={{ marginTop: 4, maxWidth: 380 }}>
            <KitStyle />
            <AndOrDrawing inp={inp} onToggle={toggle} />
          </svg>
          <div className="fk-readout">
            <span className="fk-readout__label">Circuit: y (either order)</span>
            <span className="fk-readout__value fk-num">{hw.y}</span>
          </div>
        </div>
      </div>
      <div className={`fk-panel ${agree ? 'fk-panel--ok' : 'fk-panel--bad'}`} aria-live="polite">
        <p className="fk-panel__title">{agree ? 'They agree' : 'C is one pass behind'}</p>
        <p>{verdict}</p>
      </div>
    </FigureFrame>
  );
}
