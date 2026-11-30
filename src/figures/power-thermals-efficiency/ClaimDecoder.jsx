import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { linear } from '../kit/scales.js';
import { H100_SXM, claimTflops, perWatt } from './powerModel.js';
import { SvgButton } from './parts.jsx';
import { useWidth, fmt } from './figureHelpers.js';

// One chip, one power figure, five different "efficiency" numbers. The learner clicks the conditions on
// a spec-sheet card (precision, sparsity, peak or measured) and sees the TFLOPS per watt move.

const ROWS = [
  { key: 'precision', label: 'Number format', options: [{ value: 'fp16', label: 'FP16 / BF16' }, { value: 'fp8', label: 'FP8 / INT8' }] },
  { key: 'sparse', label: 'Zeros skipped?', options: [{ value: false, label: 'dense' }, { value: true, label: 'with sparsity' }] },
  { key: 'rate', label: 'Which speed?', options: [{ value: 'peak', label: 'peak' }, { value: 'sustained', label: 'measured' }] },
];
const ALL = [
  { precision: 'fp16', sparse: false, rate: 'sustained' },
  { precision: 'fp16', sparse: false, rate: 'peak' },
  { precision: 'fp16', sparse: true, rate: 'peak' },
  { precision: 'fp8', sparse: false, rate: 'peak' },
  { precision: 'fp8', sparse: true, rate: 'peak' },
];
const same = (a, b) => a.precision === b.precision && a.sparse === b.sparse && a.rate === b.rate;
const name = (c) => `${c.precision === 'fp16' ? 'FP16' : 'FP8'}${c.sparse ? ' sparse' : ''}${c.rate === 'sustained' ? ' measured' : ''}`;

export default function ClaimDecoder() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [c, setC] = useState({ precision: 'fp16', sparse: false, rate: 'peak' });

  const pick = (key, value) => {
    const next = { ...c, [key]: value };
    // A measured figure exists only for dense 16-bit training (Llama 3); other choices fall back to peak.
    if (key === 'rate' && value === 'sustained') {
      next.precision = 'fp16';
      next.sparse = false;
    } else if (key !== 'rate' && next.rate === 'sustained' && (next.precision !== 'fp16' || next.sparse)) next.rate = 'peak';
    setC(next);
  };
  const t = claimTflops(c);
  const w = perWatt(t, H100_SXM.tdp);

  const W = narrow ? 420 : 680;
  const fs = narrow ? 12.5 : 13;
  const cardW = narrow ? W - 20 : 330;
  const rowH = 52;
  const cardH = 64 + ROWS.length * rowH;
  const barTop = narrow ? cardH + 40 : 40;
  const bx0 = narrow ? 20 : cardW + 70;
  const bx1 = W - 20;
  const xs = linear([0, 6], [bx0, bx1]);
  const H = narrow ? barTop + ALL.length * 30 + 60 : Math.max(cardH + 24, barTop + ALL.length * 30 + 60);

  return (
    <FigureFrame
      title="One chip, five efficiency numbers"
      kind="interactive"
      hint="Click the conditions on the spec card and watch the TFLOPS per watt change. The chip and its 700 W never change."
      caption="Halving the number of bits doubles the headline; counting skipped zeros (sparsity) doubles it again; real training reached about 40 % of the dense peak. Before you compare two chips, make all three conditions match."
      illustrative="the watts are the H100 SXM's maximum TDP of 700 W for every row, not a measured power. The datasheet lists sparse figures; dense is half. The measured figure is Meta's Llama 3 training (400 TFLOPS per GPU in BF16)."
      description={`NVIDIA H100 SXM, 700 W. ${name(c)}: ${fmt(t, 1)} TFLOPS, ${fmt(w.tpw, 2)} TFLOPS per watt, ${fmt(w.pjPerOp, 2)} pJ per operation. All five readings: ${ALL.map((a) => `${name(a)} ${fmt(perWatt(claimTflops(a), 700).tpw, 2)}`).join(', ')} TFLOPS per watt.`}
      controls={
        <>
          <Readout label="Throughput" value={`${fmt(t, 1)} TFLOPS`} />
          <Readout label="Per watt (÷ 700 W)" value={`${fmt(w.tpw, 2)} TFLOPS/W`} tone="good" />
          <Readout label="Energy per operation" value={`${fmt(w.pjPerOp, 2)} pJ`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A spec card with clickable conditions and a bar of TFLOPS per watt">
        <rect x="10" y="10" width={cardW} height={cardH} rx="8" fill="#fffaf0" stroke={ui.ink2} />
        <text x="24" y="34" fontSize={fs + 1} fontWeight="800" fill={ui.ink}>H100 SXM spec sheet</text>
        <text x="24" y="54" fontSize={fs - 1} fill={ui.ink2}>Max TDP: up to {H100_SXM.tdp} W (datasheet, 2023)</text>
        {ROWS.map((r, i) => {
          const y = 66 + i * rowH;
          return (
            <g key={r.key}>
              <text x="24" y={y + 14} fontSize={fs - 1} fontWeight="700" fill={ui.ink2}>{r.label}</text>
              {r.options.map((o, j) => {
                const sel = c[r.key] === o.value;
                const bw = (cardW - 40) / 2;
                const x = 24 + j * (bw + 8);
                return (
                  <SvgButton key={String(o.value)} onClick={() => pick(r.key, o.value)} label={`${r.label}: ${o.label}`} pressed={sel}>
                    <rect x={x} y={y + 20} width={bw - 8} height="26" rx="13" fill={sel ? ui.accent : '#fff'} stroke={sel ? ui.accent : ui.ink2} />
                    <text x={x + (bw - 8) / 2} y={y + 38} textAnchor="middle" fontSize={fs - 0.5} fontWeight={sel ? 800 : 500} fill={sel ? '#fff' : ui.ink}>{o.label}</text>
                  </SvgButton>
                );
              })}
            </g>
          );
        })}

        <text x={bx0} y={barTop - 14} fontSize={fs} fontWeight="700" fill={ui.ink}>TFLOPS per watt, same chip</text>
        {[0, 1, 2, 3, 4, 5, 6].map((v) => (
          <g key={v}>
            <line x1={xs(v)} x2={xs(v)} y1={barTop} y2={barTop + ALL.length * 30} stroke={ui.grid} />
            <text x={xs(v)} y={barTop + ALL.length * 30 + 16} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>{v}</text>
          </g>
        ))}
        {ALL.map((a, i) => {
          const v = perWatt(claimTflops(a), H100_SXM.tdp).tpw;
          const sel = same(a, c);
          const y = barTop + i * 30 + 4;
          return (
            <SvgButton key={name(a)} onClick={() => setC(a)} label={`${name(a)}: ${fmt(v, 2)} TFLOPS per watt`} pressed={sel}>
              <rect x={bx0} y={y} width={xs(v) - bx0} height="22" fill={sel ? ui.accent : '#e7c9a3'} style={{ transition: 'fill 0.2s' }} />
              <text x={xs(v) + 6 > bx1 - 110 ? xs(v) - 6 : xs(v) + 6} y={y + 16} textAnchor={xs(v) + 6 > bx1 - 110 ? 'end' : 'start'} fontSize={fs - 1} fontWeight={sel ? 800 : 500} fill={xs(v) + 6 > bx1 - 110 && sel ? '#fff' : ui.ink}>
                {name(a)} {fmt(v, 2)}
              </text>
            </SvgButton>
          );
        })}
      </svg>
    </FigureFrame>
  );
}
