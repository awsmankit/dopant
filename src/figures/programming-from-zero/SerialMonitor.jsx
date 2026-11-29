import { useEffect, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { CodeLine, CodePanel, MONO } from './codeParts.jsx';
import { BAUD, SERIAL_CODE, SERIAL_TOGGLE, serialAt } from './programModel.js';

// A sketch that prints a counter, beside a pretend Serial Monitor that fills in real time. Click a
// line of loop() to put // in front of it (comment it out); the board restarts with the new sketch.

const TICK = 100;
const LIMIT_MS = 60000;

export default function SerialMonitor() {
  const reduced = useReducedMotion();
  const [off, setOff] = useState(() => new Set());
  const [simMs, setSimMs] = useState(0);
  const [running, setRunning] = useState(!reduced);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      setSimMs((t) => {
        if (t + TICK >= LIMIT_MS) {
          setRunning(false);
          return LIMIT_MS;
        }
        return t + TICK;
      });
    }, TICK);
    return () => clearInterval(id);
  }, [running]);

  const out = serialAt(off, simMs, 8);
  const toggle = (i) => {
    const next = new Set(off);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setOff(next);
    setSimMs(0);
    setRunning(true);
  };

  const shown = out.lines.join('\n');
  const rate = off.has(8) ? 'no line endings' : out.perSecond >= 2 ? `about ${Math.round(out.perSecond)} lines a second` : `${out.perSecond.toFixed(0)} line a second`;

  return (
    <FigureFrame
      title="Seeing inside with the Serial Monitor"
      kind="interactive"
      hint="Click a line inside loop() to comment it out, and predict what the monitor will show."
      caption="Serial.print sends text to your computer while the sketch runs; Serial.println also ends the line. Printing a variable is the quickest way to see what a program is really doing."
      illustrative="the monitor runs in real time; timing ignores the microseconds the other lines take."
      description={`Lines commented out: ${off.size ? [...off].map((i) => SERIAL_CODE[i].trim()).join(', ') : 'none'}. After ${(simMs / 1000).toFixed(1)} s the monitor shows: ${shown.replace(/\n/g, ' / ') || 'nothing'}.`}
      controls={
        <>
          <Button primary onClick={() => setRunning((r) => !r)}>{running ? 'Pause' : 'Run'}</Button>
          <Button onClick={() => { setSimMs(0); setRunning(true); }}>Press reset on the board</Button>
          <Button onClick={() => { setOff(new Set()); setSimMs(0); setRunning(true); }}>Undo all comments</Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: '10px 12px 0', alignItems: 'stretch' }}>
        <div style={{ flex: '1 1 280px', minWidth: 0 }}>
          <CodePanel label="The sketch; lines inside loop() can be clicked to comment them out">
            {SERIAL_CODE.map((ln, i) => {
              const can = SERIAL_TOGGLE.includes(i);
              const isOff = off.has(i);
              const text = isOff ? `  // ${ln.trim()}` : ln;
              return (
                <CodeLine
                  key={i}
                  n={i + 1}
                  dim={isOff}
                  outlined={can}
                  onClick={can ? () => toggle(i) : undefined}
                  label={can ? `${isOff ? 'Turn back on' : 'Comment out'} line ${i + 1}: ${ln.trim()}` : undefined}
                >
                  {text}
                </CodeLine>
              );
            })}
          </CodePanel>
        </div>
        <div style={{ flex: '1 1 220px', minWidth: 0, display: 'flex', flexDirection: 'column', border: `2px solid ${ui.ink}`, borderRadius: 10, overflow: 'hidden', background: '#fff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '4px 8px', background: '#e8eef0', fontSize: 12.5, borderBottom: `1px solid ${ui.grid}`, flexWrap: 'wrap' }}>
            <strong>Serial Monitor</strong>
            <span>{BAUD} baud</span>
          </div>
          <pre
            aria-live="off"
            style={{
              margin: 0, padding: '6px 8px', flex: 1, minHeight: '10.5em', fontFamily: MONO, fontSize: 13, lineHeight: 1.3,
              whiteSpace: 'pre-wrap', wordBreak: 'break-all', color: ui.ink, background: '#fff', border: 0, borderRadius: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', overflow: 'hidden',
            }}
          >
            {shown}
          </pre>
          <div style={{ padding: '4px 8px', fontSize: 12.5, color: ui.ink2, borderTop: `1px solid ${ui.grid}` }}>
            time <strong className="fk-num">{(simMs / 1000).toFixed(1)} s</strong> · passes of loop() started <strong className="fk-num">{out.passes >= 20000 ? 'over 20,000' : out.passes.toLocaleString('en-US')}</strong> · {rate}
          </div>
        </div>
      </div>
    </FigureFrame>
  );
}
