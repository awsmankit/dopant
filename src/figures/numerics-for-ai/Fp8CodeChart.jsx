import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useNarrow } from '../ai/useNarrow.js';
import { E4M3, E5M2, fp8Code, fp8Census } from './numericsModel.js';

// Every positive FP8 byte (0x00-0x7F) as a cell, in two charts: read as E4M3 and read as E5M2. Clicking
// a cell (or moving with the arrow keys) selects that byte in both charts and decodes it both ways.
// Decoding comes from the shared formatsModel, tested against Table 1 of the FP8 paper.

const FORMATS = [
  { f: E4M3, name: 'E4M3', split: '1 + 4 + 3 bits, bias 7' },
  { f: E5M2, name: 'E5M2', split: '1 + 5 + 2 bits, bias 15' },
];
const KIND = {
  zero: { fill: '#e9dcc4', label: 'zero' },
  subnormal: { fill: '#c9d8f2', label: 'subnormal' },
  infinity: { fill: '#8e1f6b', label: 'infinity' },
  NaN: { fill: ui.bad, label: 'NaN' },
};
// Normal numbers: cream to deep orange as the exponent grows, so the range reads as a gradient.
function normalFill(f, E) {
  const t = (E - 1) / (2 ** f.e - 2);
  const mix = (a, b) => Math.round(a + (b - a) * t);
  return `rgb(${mix(250, 190)}, ${mix(214, 74)}, ${mix(160, 18)})`;
}
const cellFill = (f, c) => (c.kind === 'normal' ? normalFill(f, c.E) : KIND[c.kind].fill);

const num = (v) => {
  if (Number.isNaN(v)) return 'NaN';
  if (!Number.isFinite(v)) return '+∞';
  if (v === 0) return '0';
  if (Number.isInteger(v)) return v.toLocaleString('en-US');
  return String(Number(v.toPrecision(4)));
};

function explain(f, c) {
  const e = f.e;
  const ebits = c.fields.split('.')[1];
  const mbits = c.fields.split('.')[2];
  if (c.kind === 'zero') return 'Exponent and mantissa all zero: the value is 0.';
  if (c.kind === 'infinity') return `Exponent ${ebits} is all ones and the mantissa is 00: infinity, as in IEEE formats.`;
  if (c.kind === 'NaN')
    return f === E4M3
      ? `Exponent and mantissa all ones: NaN (not a number). It is E4M3's only special code; there is no infinity.`
      : `Exponent ${ebits} is all ones with a non-zero mantissa: NaN (not a number).`;
  if (c.kind === 'subnormal') return `Exponent 0${'0'.repeat(e - 1)} means subnormal: 2^${c.exp} × ${c.F}/${2 ** f.m} = ${num(c.value)}.`;
  const sig = 1 + c.F / 2 ** f.m;
  return `Exponent ${ebits} = ${c.E}, minus the bias ${f.bias}, gives 2^${c.exp}. Mantissa ${mbits} gives ${sig}. Value 2^${c.exp} × ${sig} = ${num(c.value)}${c.isMax ? ', the largest value' : ''}.`;
}

export default function Fp8CodeChart() {
  const [sel, setSel] = useState(0x7e);
  const narrow = useNarrow(700);
  const cell = 21;
  const labW = 34;
  const gridW = labW + 16 * cell;
  const gridH = 8 * cell;
  const headH = 58;
  const gap = 34;
  const W = narrow ? gridW + 8 : 2 * gridW + gap + 8;
  const blockH = headH + gridH + 24;
  const H = narrow ? 2 * blockH + 40 : blockH + 22;
  const legendY = 2 * (narrow ? blockH : 0) + (narrow ? 4 : blockH) + 14;
  const origin = (i) => (narrow ? { x: 4, y: i * blockH } : { x: 4 + i * (gridW + gap), y: 0 });

  const onKey = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 16, ArrowUp: -16 }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    setSel((s) => Math.max(0, Math.min(127, s + d)));
  };

  const decoded = FORMATS.map(({ f, name }) => ({ name, f, c: fp8Code(f, sel) }));

  return (
    <FigureFrame
      title="Two ways to spend one byte"
      kind="interactive"
      hint="Click any cell to read that byte as E4M3 and as E5M2. Start with the top row, where the largest values and the special codes live."
      caption="Only the positive codes are drawn; a negative number is the same code with the top bit set. E5M2 keeps IEEE's infinities and NaNs, so its top exponent holds no numbers; E4M3 gives that exponent back to normal numbers and keeps one NaN, so it reaches 448 with finer steps, while E5M2 reaches 57,344 with coarser ones."
      description={`Two 8 by 16 grids of the positive FP8 codes 0x00 to 0x7F, coloured by kind (zero, subnormal, normal shaded by exponent, infinity, NaN). E4M3 spends its 256 codes on 238 normal numbers, 14 subnormals, 2 zeros and 2 NaNs, with no infinity; its largest value is 0x7E = 448. E5M2 has 240 normal, 6 subnormal, 2 zeros, 2 infinities and 6 NaNs; its largest value is 0x7B = 57,344. Selected byte ${decoded[0].c.hex}: as E4M3 ${num(decoded[0].c.value)}, as E5M2 ${num(decoded[1].c.value)}.`}
      controls={
        <>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Jump to</span>
            <Button onClick={() => setSel(0x38)}>0x38</Button>
            <Button onClick={() => setSel(0x7b)}>0x7B</Button>
            <Button onClick={() => setSel(0x7c)}>0x7C</Button>
            <Button onClick={() => setSel(0x7e)}>0x7E</Button>
            <Button onClick={() => setSel(0x7f)}>0x7F</Button>
            <Button onClick={() => setSel(0x01)}>0x01</Button>
          </div>
          <div style={{ flexBasis: '100%', display: 'grid', gap: 6 }} aria-live="polite">
            {decoded.map(({ name, f, c }) => (
              <div key={name} className={`fk-panel${c.kind === 'NaN' || c.kind === 'infinity' ? ' fk-panel--bad' : ''}`} style={{ margin: 0 }}>
                <p>
                  <span className="fk-panel__title">
                    {c.hex} as {name}: {num(c.value)}
                  </span>{' '}
                  <span className="fk-panel__meta fk-num">bits {c.fields}</span>
                </p>
                <p>{explain(f, c)}</p>
              </div>
            ))}
          </div>
        </>
      }
    >
      <svg
        className="fk-svg"
        style={{ maxWidth: narrow ? 420 : 800, margin: '0 auto' }}
        viewBox={`0 0 ${W} ${H}`}
        role="grid"
        aria-label={`Positive FP8 codes. Selected ${decoded[0].c.hex}. Arrow keys move the selection.`}
        tabIndex={0}
        onKeyDown={onKey}
      >
        {FORMATS.map(({ f, name, split }, i) => {
          const o = origin(i);
          const census = fp8Census(f);
          const maxByte = f === E4M3 ? 0x7e : 0x7b;
          return (
            <g key={name} transform={`translate(${o.x} ${o.y})`}>
              <text x={labW} y={18} fontSize="15" fontWeight="800" fill={ui.ink}>
                FP8 {name}
                <tspan fontSize="11.5" fontWeight="600" fill={ui.ink2}>
                  {'  '}
                  {split}
                </tspan>
              </text>
              <text x={labW} y={34} fontSize="11" fill={ui.ink2}>
                all 256 codes: {census.normal} normal · {census.subnormal} subnormal · {census.NaN} NaN · {census.infinity} infinity
              </text>
              {Array.from({ length: 16 }, (_, c) => (
                <text key={c} x={labW + c * cell + cell / 2} y={headH - 6} textAnchor="middle" fontSize="10" fill={ui.ink2} className="fk-num">
                  {c.toString(16).toUpperCase()}
                </text>
              ))}
              {Array.from({ length: 8 }, (_, r) => (
                <text key={r} x={labW - 5} y={headH + r * cell + cell / 2 + 4} textAnchor="end" fontSize="10" fill={ui.ink2} className="fk-num">
                  0x{r}_
                </text>
              ))}
              {Array.from({ length: 128 }, (_, b) => {
                const c = fp8Code(f, b);
                const x = labW + (b % 16) * cell;
                const y = headH + Math.floor(b / 16) * cell;
                return (
                  <rect
                    key={b}
                    x={x + 0.5}
                    y={y + 0.5}
                    width={cell - 1}
                    height={cell - 1}
                    rx="2"
                    fill={cellFill(f, c)}
                    stroke={b === maxByte ? ui.ink : '#fffaf0'}
                    strokeWidth={b === maxByte ? 2 : 1}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSel(b)}
                  >
                    <title>{`${c.hex}: ${num(c.value)}`}</title>
                  </rect>
                );
              })}
              {/* the selected byte, in both charts */}
              <rect
                x={labW + (sel % 16) * cell - 1.5}
                y={headH + Math.floor(sel / 16) * cell - 1.5}
                width={cell + 3}
                height={cell + 3}
                rx="3"
                fill="none"
                stroke={ui.accent}
                strokeWidth="3"
                pointerEvents="none"
              />
              <text x={labW + 16 * cell} y={headH + gridH + 14} textAnchor="end" fontSize="11" fontWeight="700" fill={ui.ink}>
                max {f === E4M3 ? '448' : '57,344'} (black outline)
              </text>
            </g>
          );
        })}
        {/* legend */}
        <g transform={`translate(${narrow ? 4 : 4 + labW} ${legendY - 10})`} fontSize="10.5" fill={ui.ink2}>
          {[
            [KIND.zero.fill, 'zero'],
            [KIND.subnormal.fill, 'subnormal'],
            [normalFill(E4M3, 1), 'normal, small'],
            [normalFill(E4M3, 15), 'normal, large'],
            [KIND.infinity.fill, '∞'],
            [KIND.NaN.fill, 'NaN'],
          ].map(([fill, label], k) => (
            <g key={label} transform={narrow ? `translate(${(k % 3) * 120} ${Math.floor(k / 3) * 17})` : `translate(${k * 92} 0)`}>
              <rect width="11" height="11" rx="2" fill={fill} y="-1" />
              <text x="14" y="9">
                {label}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </FigureFrame>
  );
}
