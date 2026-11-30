import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { PATH } from './tapeoutModel.js';
import { useNarrow, svgButton } from './format.js';

// A first tape-out as a road with six stops. Click a stop to see what to do there, what it costs and
// the check that must pass before you move on. "Passed" lights the road up to the next stop.

export default function FirstChipPath() {
  const narrow = useNarrow();
  const [sel, setSel] = useState(0);
  const [done, setDone] = useState(0); // stops passed
  const stop = PATH[sel];

  const W = narrow ? 380 : 660;
  const FS = narrow ? 14.5 : 13;
  const n = PATH.length;
  const pts = narrow
    ? PATH.map((_, i) => ({ x: i % 2 ? 250 : 130, y: 40 + i * 62 }))
    : PATH.map((_, i) => ({ x: 60 + (i * (W - 120)) / (n - 1), y: i % 2 ? 128 : 62 }));
  const H = narrow ? 40 + (n - 1) * 62 + 40 : 186;
  const seg = (i) => `M${pts[i].x} ${pts[i].y} L${pts[i + 1].x} ${pts[i + 1].y}`;
  const freeEnd = PATH.findIndex((p) => p.id === 'pick');

  return (
    <FigureFrame
      title="Your first chip, stop by stop"
      kind="interactive"
      hint="Click each stop along the road. Press Passed when its check would pass, and the road lights up."
      caption="The first three stops cost nothing and teach the whole flow. Money is spent only at the fourth, and the wait for manufacturing is the time to build the bench that will test the chip."
      description={PATH.map((p, i) => `${i + 1}. ${p.name}: ${p.text} Check: ${p.gate}`).join(' ')}
      controls={
        <>
          <Button primary onClick={() => { setDone((d) => Math.max(d, sel + 1)); setSel(Math.min(n - 1, sel + 1)); }}>Passed, next stop</Button>
          <Button onClick={() => { setDone(0); setSel(0); }}>Start again</Button>
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Six stops to a first chip; each stop is a button">
        {PATH.slice(0, -1).map((_, i) => (
          <path key={i} d={seg(i)} stroke={i < done ? ui.ok : ui.grid} strokeWidth="10" strokeLinecap="round" />
        ))}
        {!narrow && (
          <g>
            <line x1={(pts[freeEnd - 1].x + pts[freeEnd].x) / 2} x2={(pts[freeEnd - 1].x + pts[freeEnd].x) / 2} y1={20} y2={H - 14} stroke={ui.accent} strokeDasharray="5 4" />
            <text x={(pts[freeEnd - 1].x + pts[freeEnd].x) / 2 - 8} y={H - 6} textAnchor="end" fontSize={FS - 1} fontWeight="700" fill={ui.ok}>free</text>
            <text x={(pts[freeEnd - 1].x + pts[freeEnd].x) / 2 + 8} y={H - 6} fontSize={FS - 1} fontWeight="700" fill={ui.accent}>you pay from here</text>
          </g>
        )}
        {PATH.map((p, i) => {
          const on = i === sel;
          const passed = i < done;
          const { x, y } = pts[i];
          const below = narrow ? false : i % 2 === 1;
          return (
            <g key={p.id} {...svgButton(`Stop ${i + 1}: ${p.name}`, () => setSel(i), on)}>
              <circle cx={x} cy={y} r={on ? 19 : 16} fill={passed ? ui.ok : on ? ui.accent : ui.paper} stroke={passed ? ui.ok : ui.accent} strokeWidth="2.5" />
              <text x={x} y={y + 5} textAnchor="middle" fontSize={FS + 1} fontWeight="800" fill={passed || on ? '#fff' : ui.accent}>{passed ? '✓' : i + 1}</text>
              <text
                x={narrow ? (i % 2 ? x - 26 : x + 26) : x}
                y={narrow ? y + 5 : below ? y + 38 : y - 26}
                textAnchor={narrow ? (i % 2 ? 'end' : 'start') : 'middle'}
                fontSize={FS}
                fontWeight={on ? 800 : 600}
                fill={on ? ui.accent : ui.ink}
              >
                {p.name}
              </text>
            </g>
          );
        })}
      </svg>
      <div className={`fk-panel${sel < done ? ' fk-panel--ok' : ''}`} aria-live="polite">
        <p className="fk-panel__title">{sel + 1}. {stop.name}</p>
        <p>{stop.text}</p>
        <p className="fk-panel__meta">
          {stop.cost ? `Cost: ${stop.cost}. ` : ''}
          {stop.time ? `Time: ${stop.time}. ` : ''}
          Check before moving on: {stop.gate}
        </p>
      </div>
    </FigureFrame>
  );
}
