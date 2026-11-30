import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { BLOCK_OPS, captureBlock } from './compilerModel.js';
import { SvgButton } from './parts.jsx';

// A six-line MLP block and what torch.compile makes of it. Clicking the slot between two lines
// inserts a print(h), which Dynamo cannot trace: the graph is cut there.

const W = 560;
const HEAD = 34;
const OP_H = 38;
const GAP_H = 22;
const BREAK_H = 34;
const KX = 328;
const KW = 214;

export default function GraphCapture() {
  const [breaks, setBreaks] = useState(() => new Set());
  const [mode, setMode] = useState('compile');
  const eager = mode === 'eager';
  const r = captureBlock(breaks, eager);

  const toggle = (i) =>
    setBreaks((b) => {
      const n = new Set(b);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  // Lay the rows out top to bottom.
  const rows = [];
  let y = HEAD;
  BLOCK_OPS.forEach((op, i) => {
    rows.push({ type: 'op', i, y, h: OP_H });
    y += OP_H;
    if (i < BLOCK_OPS.length - 1) {
      const h = breaks.has(i) ? BREAK_H : GAP_H;
      rows.push({ type: 'gap', i, y, h });
      y += h;
    }
  });
  const H = y + 12;
  const opRow = (i) => rows.find((row) => row.type === 'op' && row.i === i);
  const gapRow = (i) => rows.find((row) => row.type === 'gap' && row.i === i);
  const kernelOf = (i) => r.kernels.findIndex((k) => k.includes(i));

  const graphColors = [ui.blue, ui.ok, '#8e1f6b', '#b38600', ui.ink2, ui.accent];

  return (
    <FigureFrame
      title="Graph capture, and what a graph break costs"
      kind="interactive"
      hint="Click a dotted slot between two lines to insert a print(h). Try the slot after h + b1, then the one after F.gelu."
      caption="Inside one graph the compiler fuses neighbouring elementwise operations into one kernel. A break between two lines that would have fused splits their kernel and sends one more tensor through memory; a break between two kernels costs only the trip back to Python."
      illustrative="the fusion rule (elementwise neighbours fuse, each matrix multiply is its own kernel) is a simplification of what TorchInductor does by default."
      description={`${eager ? 'Eager mode: every line runs as its own kernel.' : `torch.compile with ${breaks.size} graph break${breaks.size === 1 ? '' : 's'}: ${r.graphs.length} graph${r.graphs.length === 1 ? '' : 's'}.`} ${r.kernels.length} kernels; ${r.roundTrips} tensors pass through memory between kernels.`}
      controls={
        <>
          <Segmented
            label="Run as"
            value={mode}
            options={[{ value: 'eager', label: 'Eager' }, { value: 'compile', label: 'torch.compile' }]}
            onChange={setMode}
          />
          <Readout label="Graphs" value={eager ? '-' : r.graphs.length} />
          <Readout label="Kernels" value={r.kernels.length} />
          <Readout label="Tensors through memory" value={r.roundTrips} tone={r.roundTrips > 3 ? 'bad' : 'good'} />
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The block's code and the kernels it becomes">
        <text x={14} y={22} fontSize="15" fontFamily="var(--mono)" fill={ui.ink2}>def block(x):</text>
        <text x={KX} y={22} fontSize="14" fontWeight="700" fill={ui.ink2}>{eager ? 'kernels (no graph)' : 'graphs and kernels'}</text>

        {/* Graph frames */}
        {!eager &&
          r.graphs.map((g, gi) => {
            const top = opRow(g[0]).y + 1;
            const bot = opRow(g[g.length - 1]).y + OP_H - 1;
            return (
              <g key={`g${gi}`}>
                <rect x={KX - 8} y={top} width={KW + 16} height={bot - top} rx="8" fill="none" stroke={graphColors[gi % graphColors.length]} strokeWidth="2" strokeDasharray="6 4" />
                <text x={KX + KW + 2} y={top + 17} textAnchor="end" fontSize="12" fontWeight="700" fill={graphColors[gi % graphColors.length]}>graph {gi + 1}</text>
              </g>
            );
          })}

        {/* Kernel boxes */}
        {r.kernels.map((k, ki) => {
          const top = opRow(k[0]).y + 6;
          const bot = opRow(k[k.length - 1]).y + OP_H - 6;
          return (
            <g key={`k${ki}`}>
              <rect x={KX} y={top} width={KW - 58} height={bot - top} rx="6" fill={BLOCK_OPS[k[0]].kind === 'mm' ? '#dfe7f6' : '#e4f0e6'} stroke={ui.ink} strokeWidth="1.3" />
              <text x={KX + 10} y={(top + bot) / 2 + (k.length > 1 ? -2 : 5)} fontSize="14" fontWeight="700" fill={ui.ink}>kernel {ki + 1}</text>
              {k.length > 1 && (
                <text x={KX + 10} y={(top + bot) / 2 + 15} fontSize="12.5" fill={ui.ok} fontWeight="700">{k.length} ops fused</text>
              )}
            </g>
          );
        })}

        {/* Code lines */}
        {BLOCK_OPS.map((op, i) => {
          const row = opRow(i);
          return (
            <g key={`op${i}`}>
              <text x={30} y={row.y + OP_H / 2 + 5} fontSize="16" fontFamily="var(--mono)" fill={ui.ink}>{op.code}</text>
              <line x1={232} x2={KX - 12} y1={row.y + OP_H / 2} y2={row.y + OP_H / 2} stroke={ui.grid} strokeWidth="1.5" />
            </g>
          );
        })}

        {/* Gap slots: click to insert or remove a print */}
        {BLOCK_OPS.slice(0, -1).map((_, i) => {
          const row = gapRow(i);
          const on = breaks.has(i);
          const boundary = kernelOf(i) !== kernelOf(i + 1);
          return (
            <g key={`gap${i}`}>
              <SvgButton
                label={on ? `Remove print(h) after line ${i + 1}` : `Insert print(h) after line ${i + 1}`}
                pressed={on}
                onActivate={() => toggle(i)}
              >
                <rect x={24} y={row.y + 2} width={196} height={row.h - 4} rx="5" fill={on ? '#fbe7e2' : 'transparent'} stroke={on ? ui.bad : ui.accent} strokeWidth="1.3" strokeDasharray={on ? 'none' : '3 3'} />
                <text x={34} y={row.y + row.h / 2 + 5} fontSize={on ? 15 : 12.5} fontFamily={on ? 'var(--mono)' : 'var(--sans)'} fontWeight={on ? 400 : 700} fill={on ? ui.bad : ui.accent}>
                  {on ? 'print(h)   ✕' : '+ insert print(h)'}
                </text>
              </SvgButton>
              {boundary && (
                <text x={KX + 10} y={row.y + row.h / 2 + 4} fontSize="12" fontWeight="700" fill={ui.accent}>↕ via memory</text>
              )}
              {on && !eager && (
                <text x={KX + 96} y={row.y + row.h / 2 + 4} fontSize="12" fontWeight="700" fill={ui.bad}>Python runs</text>
              )}
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
