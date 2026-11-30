import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { StepControls } from '../kit/controls.jsx';
import { useStepper } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { HLO_INTERMEDIATE_BYTES, LOWERING } from './compilerModel.js';
import { SvgButton } from './parts.jsx';

// relu(x @ w + b) through four forms captured from JAX 0.12.1 on a CPU: Python, jaxpr, StableHLO and
// optimised HLO. Each box is one operation; in the last step the frames are XLA's two fusions.

const W = 560;
const TOP = 58;
const NODE_H = 40;
const STEP = 60;
const NX = 150;
const NW = 250;
const MAX_NODES = Math.max(...LOWERING.map((s) => s.nodes.length));
const H = TOP + MAX_NODES * STEP + 4;

export default function LoweringSteps() {
  const stepper = useStepper(LOWERING.length, { intervalMs: 2600 });
  const s = LOWERING[stepper.step];
  const [picked, setPicked] = useState('dot');
  const node = s.nodes.find((n) => n.id === picked) ?? s.nodes[0];
  const kernels = s.groups.length;

  const split = s.groups.length > 1 ? s.groups[0].to : Infinity;
  const ny = (i) => TOP + i * STEP + (i > split ? 28 : 0);
  const kb = (HLO_INTERMEDIATE_BYTES / 1000).toFixed(0);

  return (
    <FigureFrame
      title="One function, lowered step by step"
      kind="animation"
      hint="Press Next to lower the function one level. Click any box to see its exact line of IR."
      caption="Each level states more: the jaxpr adds shapes, StableHLO spells out every broadcast, and the optimised HLO groups operations into fusions, one kernel each. Here the bias add and relu merged, but the matrix multiply did not."
      illustrative="real output for this function, abbreviated to one line per operation; another backend or version may fuse differently."
      description={`Step ${stepper.step + 1} of ${LOWERING.length}: ${s.name}. Operations: ${s.nodes.map((n) => n.label).join(', ')}.${kernels ? ` ${kernels} fusions, so ${kernels} kernels; the ${kb} kB matrix-multiply result crosses memory between them.` : ''} Selected: ${node.line}`}
      controls={<StepControls stepper={stepper} count={LOWERING.length} caption={s.caption} />}
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`${s.name}: one box per operation`}>
        {/* level tabs */}
        {LOWERING.map((l, i) => (
          <SvgButton key={l.id} label={`Show ${l.name}`} pressed={i === stepper.step} onActivate={() => stepper.setStep(i)}>
            <rect x={12 + i * 136} y={6} width={128} height={30} rx="15" fill={i === stepper.step ? ui.ink : ui.paper} stroke={ui.ink} strokeWidth="1.3" />
            <text x={76 + i * 136} y={26} textAnchor="middle" fontSize="14" fontWeight="700" fill={i === stepper.step ? ui.paper : ui.ink}>{l.name}</text>
          </SvgButton>
        ))}

        {/* inputs */}
        {[['x', '128 × 256'], ['w', '256 × 512'], ['b', '512']].map(([n, shape], i) => {
          const bIdx = s.nodes.findIndex((nd) => nd.id.startsWith('bc'));
          const target = n === 'b' ? (bIdx >= 0 ? bIdx : s.nodes.findIndex((nd) => nd.id === 'add')) : 0;
          return (
          <g key={n}>
            <path d={`M110 ${ny(i) + NODE_H / 2} C ${NX - 20} ${ny(i) + NODE_H / 2}, ${NX - 30} ${ny(target) + NODE_H / 2}, ${NX} ${ny(target) + NODE_H / 2}`} fill="none" stroke={ui.blue} strokeWidth="1.4" />
            <rect x={14} y={ny(i) + 4} width={96} height={NODE_H - 8} rx="16" fill="#dfe7f6" stroke={ui.blue} />
            <text x={62} y={ny(i) + NODE_H / 2 + 5} textAnchor="middle" fontSize="13" fill={ui.blue}>
              <tspan fontWeight="800">{n}</tspan> {shape}
            </text>
          </g>
          );
        })}

        {/* fusion frames */}
        {s.groups.map((g, gi) => {
          const y0 = ny(g.from) - 8;
          const y1 = ny(g.to) + NODE_H + 8;
          return (
            <g key={g.name}>
              <rect x={NX - 12} y={y0} width={NW + 24} height={y1 - y0} rx="10" fill={gi === 0 ? '#dfe7f6' : '#e4f0e6'} stroke={gi === 0 ? ui.blue : ui.ok} strokeWidth="2.2" />
              <text x={NX + NW + 20} y={y0 + 18} fontSize="13" fontWeight="800" fill={gi === 0 ? ui.blue : ui.ok}>kernel {gi + 1}</text>
              <text x={NX + NW + 20} y={y0 + 34} fontSize="11.5" fill={ui.ink2}>{g.label.replace('fusion, ', '')}</text>
            </g>
          );
        })}

        {/* edges */}
        {s.nodes.slice(1).map((n, i) => (
          <line key={`e${n.id}${i}`} x1={NX + NW / 2} x2={NX + NW / 2} y1={ny(i) + NODE_H} y2={ny(i + 1)} stroke={ui.ink} strokeWidth="1.5" />
        ))}

        {/* memory crossing between the two fusions */}
        {s.groups.length > 1 && (
          <text x={NX + NW / 2 + 10} y={ny(split) + NODE_H + 32} fontSize="13" fontWeight="800" fill={ui.accent}>↕ {kb} kB through memory</text>
        )}

        {/* operation nodes */}
        {s.nodes.map((n, i) => {
          const on = n.id === node.id;
          return (
            <SvgButton key={`${s.id}-${n.id}-${i}`} label={`${n.label}: show its IR line`} pressed={on} onActivate={() => setPicked(n.id)}>
              <rect x={NX} y={ny(i)} width={NW} height={NODE_H} rx="7" fill={on ? ui.accent : ui.paper} stroke={on ? ui.accent : ui.ink} strokeWidth={on ? 2.4 : 1.4} />
              <text x={NX + NW / 2} y={ny(i) + NODE_H / 2 + 5.5} textAnchor="middle" fontSize="15" fontWeight="700" fontFamily="var(--mono)" fill={on ? '#fff' : ui.ink}>{n.label}</text>
            </SvgButton>
          );
        })}
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__meta">{s.name}, selected line</p>
        <p style={{ fontFamily: 'var(--mono)', fontSize: '0.86rem', overflowWrap: 'anywhere' }}>{node.line}</p>
      </div>
    </FigureFrame>
  );
}
