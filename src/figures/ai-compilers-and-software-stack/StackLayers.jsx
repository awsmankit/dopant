import { useEffect, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { STACK, STACK_GROUPS } from './compilerModel.js';
import { SvgButton } from './parts.jsx';

// Nine layers from a line of PyTorch to the chip. Click a layer, or send the op down, and the panel
// shows what y = gelu(x @ W + b) looks like there and which tools work at that layer.

const W = 560;
const ROW = 34;
const TOP = 10;
const X0 = 118;
const BW = 280;
const H = TOP + STACK.length * ROW + 8;

export default function StackLayers() {
  const [sel, setSel] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const layer = STACK[sel];
  const group = STACK_GROUPS[layer.group];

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
    }, reduced ? 500 : 1300);
    return () => clearInterval(t);
  }, [playing, reduced]);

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
      title="From one line of PyTorch to the chip"
      kind="interactive"
      hint="Click any layer, or send the op down and watch its form change at each one."
      caption="The compiler layers decide what the chip will do: which operations merge, how they are cut into tiles, which code runs. The runtime and driver only deliver that work."
      description={`Nine layers from top to bottom: ${STACK.map((s) => s.name).join(', ')}. Selected: ${layer.name}. Tools: ${layer.tools}. The op looks like: ${layer.form}. This layer decides: ${layer.decides}`}
      controls={
        <>
          <Button primary onClick={() => { setSel(0); setPlaying(true); }}>Send the op down</Button>
          <Button onClick={() => pick(Math.max(0, sel - 1))} disabled={sel === 0}>Up a layer</Button>
          <Button onClick={() => pick(Math.min(STACK.length - 1, sel + 1))} disabled={sel === STACK.length - 1}>Down a layer</Button>
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The nine layers; each one is a button">
        {spans.map((sp) => {
          const y0 = TOP + sp.from * ROW + 4;
          const y1 = TOP + sp.to * ROW + ROW - 4;
          const g = STACK_GROUPS[sp.group];
          return (
            <g key={sp.group}>
              <path d={`M${X0 - 12} ${y0} h-6 v${y1 - y0} h6`} fill="none" stroke={g.color} strokeWidth="2.5" />
              <text x={X0 - 24} y={(y0 + y1) / 2 + 5} textAnchor="end" fontSize="15" fontWeight="700" fill={g.color}>{g.label}</text>
            </g>
          );
        })}
        {STACK.map((s, i) => {
          const y = TOP + i * ROW;
          const on = i === sel;
          const passed = i < sel;
          const g = STACK_GROUPS[s.group];
          return (
            <SvgButton key={s.id} label={s.name} pressed={on} onActivate={() => pick(i)}>
              <rect
                x={X0} y={y + 3} width={BW} height={ROW - 6} rx="6"
                fill={on ? g.color : passed ? '#f3e3c6' : ui.paper}
                stroke={on ? g.color : ui.ink} strokeWidth={on ? 2.5 : 1.3}
                style={{ transition: 'fill 250ms' }}
              />
              <text x={X0 + 14} y={y + ROW / 2 + 5.5} fontSize="15" fontWeight="700" fill={on ? '#fff' : ui.ink}>{s.name}</text>
            </SvgButton>
          );
        })}
        <g style={{ transform: `translateY(${TOP + sel * ROW}px)`, transition: reduced ? 'none' : 'transform 700ms cubic-bezier(.6,0,.3,1)' }}>
          <path d={`M${X0 + BW + 8} ${ROW / 2} l10 -8 v16 z`} fill={ui.accent} />
          <rect x={X0 + BW + 18} y={ROW / 2 - 13} width="142" height="26" rx="13" fill={ui.accent} />
          <text x={X0 + BW + 89} y={ROW / 2 + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff" fontFamily="var(--mono)">gelu(x@W+b)</text>
        </g>
      </svg>
      <div className="fk-panel" aria-live="polite" style={{ '--c': group.color }}>
        <p className="fk-panel__title">{layer.name}</p>
        <p><strong>The op here:</strong> <code>{layer.form}</code></p>
        <p><strong>Tools:</strong> {layer.tools}</p>
        <p><strong>Decides:</strong> {layer.decides}</p>
      </div>
    </FigureFrame>
  );
}
