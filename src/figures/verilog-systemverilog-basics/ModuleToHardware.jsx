import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { KitStyle } from '../logic/circuitKit.jsx';
import { AndOrDrawing, CodeLine, CodePanel, LineStyle } from './hdlParts.jsx';
import { AND_OR_SIZE } from './hdlStyle.js';
import { andOr, MODULE_LINES } from './hdlModel.js';

// A whole module, line by line. Clicking a line outlines the part of the hardware it creates; the
// inputs are live switches, so the box can also be played with.

export default function ModuleToHardware() {
  const [sel, setSel] = useState(5); // assign x = a & b;
  const [inp, setInp] = useState({ a: 1, b: 0, c: 0 });
  const line = MODULE_LINES[sel];
  const hw = andOr(inp);
  const toggle = (n) => setInp((s) => ({ ...s, [n]: 1 - s[n] }));

  return (
    <FigureFrame
      title="A module is a box with pins"
      kind="interactive"
      hint="Click any line of the module to see the part it makes. Click a, b or c to change an input."
      caption="module and endmodule draw the box, input and output make its pins, wire makes a connection inside it, and each assign makes a gate that is always working."
      description={`The module and_or has input pins a, b, c and output pin y, an inside wire x, and two assign lines: x = a & b (an AND gate) and y = x | c (an OR gate fed by x and c). Selected line: ${line.code.trim()}. ${line.text} Inputs a = ${inp.a}, b = ${inp.b}, c = ${inp.c} give x = ${hw.x} and y = ${hw.y}.`}
    >
      <LineStyle />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, padding: '10px 12px 0', alignItems: 'center' }}>
        <CodePanel label="The and_or module; each line is a button" title="and_or.v" style={{ flex: '1 1 230px' }}>
          {MODULE_LINES.map((l, i) => (
            <CodeLine key={i} n={i + 1} active={i === sel} onClick={() => setSel(i)} label={`Line ${i + 1}: ${l.code.trim()}. Show the part it makes.`}>
              {l.code}
            </CodeLine>
          ))}
        </CodePanel>
        <div style={{ flex: '1 1 270px', minWidth: 0 }}>
          <svg className="fk-svg" viewBox={`0 0 ${AND_OR_SIZE.w} ${AND_OR_SIZE.h}`} role="group" aria-label="The hardware the module describes" style={{ maxWidth: 420 }}>
            <KitStyle />
            <AndOrDrawing inp={inp} onToggle={toggle} box="and_or" hl={new Set([line.part])} />
          </svg>
        </div>
      </div>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">
          Line {sel + 1}: {line.title}
        </p>
        <p>{line.text}</p>
      </div>
    </FigureFrame>
  );
}
