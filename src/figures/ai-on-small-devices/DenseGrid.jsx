import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { denseMacs, fmtCount } from './edgeAiModel.js';
import { SvgButton } from './parts.jsx';
import { useNarrow, clamp } from './layout.js';

// A dense layer as a grid: one column per input, one row per output, one square per weight. Each
// square is one multiply-accumulate per answer. The learner drags the right edge and the bottom edge.

const MAX_IN = 16;
const MAX_OUT = 10;

export default function DenseGrid() {
  const [svgRef, narrow] = useNarrow();
  const [nIn, setIn] = useState(6);
  const [nOut, setOut] = useState(4);
  const [row, setRow] = useState(1);

  const W = narrow ? 340 : 700;
  const fs = narrow ? 15 : 14;
  const cell = narrow ? 18 : 30;
  const x0 = narrow ? 44 : (W - MAX_IN * cell) / 2 + 20;
  const y0 = 56;
  const H = y0 + MAX_OUT * cell + (narrow ? 96 : 70);

  const macs = denseMacs(nIn, nOut);
  const r = Math.min(row, nOut - 1);
  const w = (i) => `w${r + 1},${i}·x${i}`;
  const terms = nIn <= 3 ? Array.from({ length: nIn }, (_, i) => w(i + 1)).join(' + ') : `${w(1)} + ${w(2)} + … + ${w(nIn)}`;

  return (
    <FigureFrame
      title="A dense layer: one MAC per weight"
      kind="interactive"
      hint="Drag the right edge of the grid to add inputs and the bottom edge to add outputs; click an output to light its MACs."
      caption="Every square is one weight, used once per answer in one multiply-accumulate. So MACs = inputs × outputs, and the weights take the same count in bytes in int8 (4 times as many in float32)."
      description={`${nIn} inputs and ${nOut} outputs: ${macs} weights and ${macs} MACs per answer. Output y${r + 1} = ${terms}, which is ${nIn} MACs. The weights take ${macs} bytes in int8 or ${macs * 4} bytes in float32.`}
      controls={
        <>
          <Readout label="MACs per answer" value={`${nIn} × ${nOut} = ${macs}`} />
          <Readout label="Weights" value={macs} />
          <Readout label="Bytes (int8 / float32)" value={`${fmtCount(macs)} / ${fmtCount(macs * 4)}`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A dense layer drawn as a grid of weights">
        <rect x={x0} y={y0} width={MAX_IN * cell} height={MAX_OUT * cell} fill="none" stroke={ui.grid} strokeDasharray="4 4" />
        <text x={x0} y={18} fontSize={fs} fill={ui.ink2}>
          inputs <tspan fontWeight="800" fill={ui.ink}>{nIn}</tspan>
          {'   ·   outputs '}
          <tspan fontWeight="800" fill={ui.ink}>{nOut}</tspan>
        </text>

        {/* input dots */}
        {Array.from({ length: nIn }, (_, i) => (
          <g key={i}>
            <circle cx={x0 + i * cell + cell / 2} cy={y0 - 14} r={narrow ? 5 : 6} fill={ui.blue} />
            {(nIn <= 8 || i === 0 || i === nIn - 1) && !narrow && (
              <text x={x0 + i * cell + cell / 2} y={y0 - 26} textAnchor="middle" fontSize={fs - 3} fill={ui.blue}>{`x${i + 1}`}</text>
            )}
          </g>
        ))}

        {/* weight squares */}
        {Array.from({ length: nOut }, (_, j) => (
          <g key={j}>
            {Array.from({ length: nIn }, (_, i) => (
              <rect
                key={i}
                x={x0 + i * cell + 1.5}
                y={y0 + j * cell + 1.5}
                width={cell - 3}
                height={cell - 3}
                rx="3"
                fill={j === r ? ui.accent : ui.blue}
                opacity={j === r ? 0.9 : 0.25}
              />
            ))}
            <SvgButton onClick={() => setRow(j)} label={`Light the MACs of output y${j + 1}`} pressed={j === r}>
              <rect x={x0 - (narrow ? 42 : 60)} y={y0 + j * cell} width={narrow ? 40 : 54} height={cell} fill="transparent" />
              <circle cx={x0 - 12} cy={y0 + j * cell + cell / 2} r={narrow ? 5 : 6} fill={j === r ? ui.accent : ui.ok} />
              <text x={x0 - 22} y={y0 + j * cell + cell / 2 + 4} textAnchor="end" fontSize={fs - 2} fill={j === r ? ui.accent : ui.ink} fontWeight={j === r ? 800 : 400}>{`y${j + 1}`}</text>
            </SvgButton>
          </g>
        ))}

        {/* edges to drag */}
        <DragHandle
          svgRef={svgRef}
          x={x0 + nIn * cell}
          y={y0 + (nOut * cell) / 2}
          axis="x"
          label="Number of inputs"
          valueText={`${nIn} inputs`}
          onDrag={({ x }) => setIn(clamp(Math.round((x - x0) / cell), 1, MAX_IN))}
          onStep={(dir) => setIn((n) => clamp(n + dir, 1, MAX_IN))}
        >
          <rect x="-5" y="-16" width="10" height="32" rx="5" fill={ui.accent} stroke="#fff" strokeWidth="2" />
        </DragHandle>
        <DragHandle
          svgRef={svgRef}
          x={x0 + (nIn * cell) / 2}
          y={y0 + nOut * cell}
          axis="y"
          label="Number of outputs"
          valueText={`${nOut} outputs`}
          onDrag={({ y }) => setOut(clamp(Math.round((y - y0) / cell), 1, MAX_OUT))}
          onStep={(dir) => setOut((n) => clamp(n + dir, 1, MAX_OUT))}
        >
          <rect x="-16" y="-5" width="32" height="10" rx="5" fill={ui.accent} stroke="#fff" strokeWidth="2" />
        </DragHandle>

        {/* the lit row as a sum */}
        <text x={narrow ? 12 : x0} y={y0 + MAX_OUT * cell + 30} fontSize={fs} fill={ui.ink}>
          <tspan fill={ui.accent} fontWeight="800">{`y${r + 1}`}</tspan>
          {` = ${terms}`}
        </text>
        <text x={narrow ? 12 : x0} y={y0 + MAX_OUT * cell + 54} fontSize={fs} fill={ui.ink2}>
          {narrow ? `${nIn} MACs × ${nOut} outputs = ` : `${nIn} MACs for this output, × ${nOut} outputs = `}
          <tspan fontWeight="800" fill={ui.ink}>{`${macs} MACs`}</tspan>
        </text>
      </svg>
    </FigureFrame>
  );
}
