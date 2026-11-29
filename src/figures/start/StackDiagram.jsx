import { useEffect, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { GROUPS, STACK } from './startModel.js';

// Ten layers from PyTorch to the data centre. Pick a layer to see what it decides and what it hides;
// "Send the op down" walks y = x @ W through every layer in turn.

const W = 640;
const ROW = 38;
const TOP = 16;
const X0 = 150;
const BW = 300;
const H = TOP + STACK.length * ROW + 10;

export default function StackDiagram() {
  const [sel, setSel] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const layer = STACK[sel];

  useEffect(() => {
    if (!playing) return undefined;
    const t = setInterval(() => {
      setSel((s) => {
        if (s >= STACK.length - 1) {
          setPlaying(false);
          return s;
        }
        return s + 1;
      });
    }, reduced ? 400 : 1100);
    return () => clearInterval(t);
  }, [playing, reduced]);

  // Brace spans per group, in row order.
  const spans = [];
  STACK.forEach((s, i) => {
    const last = spans[spans.length - 1];
    if (last && last.group === s.group) last.to = i;
    else spans.push({ group: s.group, from: i, to: i });
  });

  const pick = (i) => {
    setPlaying(false);
    setSel(i);
  };

  return (
    <FigureFrame
      title="One op, ten layers"
      kind="interactive"
      hint="Click any layer, or send the op down and watch it pass through each one."
      caption="Each layer gives the one above a simpler picture and makes decisions the layer above never sees. The instruction set in the middle is the contract between software and hardware."
      description={`A stack of ten layers from top to bottom: ${STACK.map((s) => s.name).join(', ')}. Selected: ${layer.name}. It decides: ${layer.decides} It hides: ${layer.hides}`}
      controls={
        <>
          <Button primary onClick={() => { setSel(0); setPlaying(true); }}>Send the op down</Button>
          <Button onClick={() => pick(Math.max(0, sel - 1))} disabled={sel === 0}>Up a layer</Button>
          <Button onClick={() => pick(Math.min(STACK.length - 1, sel + 1))} disabled={sel === STACK.length - 1}>Down a layer</Button>
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The ten layers; each one is a button">
        {spans.map((sp) => {
          const y0 = TOP + sp.from * ROW + 4;
          const y1 = TOP + sp.to * ROW + ROW - 4;
          const g = GROUPS[sp.group];
          return (
            <g key={sp.group}>
              <path d={`M${X0 - 14} ${y0} h-6 v${y1 - y0} h6`} fill="none" stroke={g.color} strokeWidth="2.5" />
              <text x={X0 - 26} y={(y0 + y1) / 2 + 4} textAnchor="end" fontSize="13" fontWeight="700" fill={g.color}>{g.label}</text>
            </g>
          );
        })}
        {STACK.map((s, i) => {
          const y = TOP + i * ROW;
          const on = i === sel;
          const passed = i < sel;
          const g = GROUPS[s.group];
          return (
            <g
              key={s.id}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={s.name}
              onClick={() => pick(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  pick(i);
                }
              }}
              style={{ cursor: 'pointer' }}
              className="fk-hit"
            >
              <rect
                x={X0} y={y + 3} width={BW} height={ROW - 6} rx="6"
                fill={on ? g.color : passed ? '#f3e3c6' : ui.paper}
                stroke={on ? g.color : ui.ink} strokeWidth={on ? 2.5 : 1.3}
                style={{ transition: 'fill 250ms' }}
              />
              <text x={X0 + 14} y={y + ROW / 2 + 5} fontSize="14.5" fontWeight="700" fill={on ? '#fff' : ui.ink}>{s.name}</text>
              <text x={X0 + BW - 12} y={y + ROW / 2 + 5} textAnchor="end" fontSize="12" fill={on ? '#fff' : ui.ink2}>{s.example}</text>
            </g>
          );
        })}
        {/* The op, riding beside the selected layer. */}
        <g style={{ transform: `translateY(${TOP + sel * ROW}px)`, transition: reduced ? 'none' : 'transform 700ms cubic-bezier(.6,0,.3,1)' }}>
          <path d={`M${X0 + BW + 10} ${ROW / 2} l10 -8 v16 z`} fill={ui.accent} />
          <rect x={X0 + BW + 20} y={ROW / 2 - 14} width="118" height="28" rx="14" fill={ui.accent} />
          <text x={X0 + BW + 79} y={ROW / 2 + 5} textAnchor="middle" fontSize="13.5" fontWeight="800" fill="#fff" fontFamily="var(--mono)">y = x @ W</text>
        </g>
      </svg>
      <div className="fk-panel" aria-live="polite" style={{ '--c': GROUPS[layer.group].color }}>
        <p className="fk-panel__title">{layer.name}</p>
        <p><strong>Decides:</strong> {layer.decides}</p>
        <p><strong>Hides from the layer above:</strong> {layer.hides}</p>
      </div>
    </FigureFrame>
  );
}
