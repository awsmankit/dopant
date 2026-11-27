import { useId, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { KitStyle } from './circuitKit.jsx';
import { levelColor } from './circuitGeom.js';
import { useWidth } from './circuitHooks.js';
import { FORMATS, decode, encode, hex, showValue } from './fpModel.js';

// FP32, FP16 and BF16 bit patterns drawn to one bit scale. Every bit is a switch on the drawing; the
// fields and the decoded value update at once. Typing a number (or a preset) encodes it in all three.

const ORDER = ['fp32', 'fp16', 'bf16'];
const FIELD_FILL = { s: '#f6d9c8', e: '#d9e4f5', f: '#dcefe0' };
const FIELD_INK = { s: '#8e1f6b', e: '#2457b5', f: '#2a6b43' };
const PRESETS = [
  { label: 'π', x: Math.PI },
  { label: '1', x: 1 },
  { label: '0.1', x: 0.1 },
  { label: '65,504', x: 65504 },
  { label: '70,000', x: 70000 },
  { label: '1e−6', x: 1e-6 },
  { label: '−0', x: -0 },
];

function fieldOf(fmt, i) {
  // i counts from the most significant bit (0 = sign)
  const f = FORMATS[fmt];
  return i === 0 ? 's' : i <= f.e ? 'e' : 'f';
}

function formula(fmt, d) {
  const f = FORMATS[fmt];
  const s = `(−1)^${d.S}`;
  if (d.kind === 'normal') return `${s} × (1 + ${d.F}/2^${f.m}) × 2^(${d.E} − ${f.bias})`;
  if (d.kind === 'subnormal') return `${s} × (${d.F}/2^${f.m}) × 2^(1 − ${f.bias})   subnormal: no hidden 1`;
  if (d.kind === 'zero') return 'exponent and fraction all 0: zero (it keeps its sign)';
  if (d.kind === 'inf') return 'exponent all 1, fraction 0: infinity';
  return 'exponent all 1, fraction not 0: NaN (not a number)';
}

export default function FpBitLayouts() {
  const [bits, setBits] = useState(() => Object.fromEntries(ORDER.map((k) => [k, encode(k, Math.PI)])));
  const [source, setSource] = useState({ x: Math.PI, label: 'π' });
  const [text, setText] = useState('3.14159265358979');
  const [wrapRef, width] = useWidth();
  const inputId = useId();
  const narrow = width < 600;

  const perLine = narrow ? 16 : 32;
  const cell = narrow ? 25 : 21;
  const X0 = narrow ? 12 : 86;
  const W = narrow ? X0 + 16 * cell + 12 : X0 + 32 * cell + 14;
  const fs = narrow ? 1.25 : 1;

  const setAll = (x, label) => {
    setBits(Object.fromEntries(ORDER.map((k) => [k, encode(k, x)])));
    setSource({ x, label });
  };
  const flip = (fmt, i) => {
    const n = FORMATS[fmt].bits;
    setBits((b) => ({ ...b, [fmt]: Number(BigInt.asUintN(n, BigInt(b[fmt]) ^ (1n << BigInt(n - 1 - i)))) }));
  };

  // layout: each format gets a header line, its bit lines and two text lines
  const rows = [];
  let yNext = 26;
  for (const fmt of ORDER) {
    const f = FORMATS[fmt];
    const lines = Math.ceil(f.bits / perLine);
    const top = yNext + 20 * fs;
    yNext = top + lines * (cell + 16) + 44 * fs;
    rows.push({ fmt, f, top, lines });
  }
  const H = yNext + 4;

  const decoded = Object.fromEntries(ORDER.map((k) => [k, decode(k, bits[k])]));
  const err = (k) => {
    if (!source || !Number.isFinite(decoded[k].value) || !Number.isFinite(source.x) || source.x === 0) return null;
    return Math.abs((decoded[k].value - source.x) / source.x);
  };

  return (
    <FigureFrame
      title="One number, three floating-point layouts"
      kind="interactive"
      hint="Click any bit to flip it and watch the value change, or pick a number below and compare how FP32, FP16 and BF16 store it."
      caption="Every format is sign, exponent, fraction. BF16 keeps FP32's 8-bit exponent (the same range, so it is the top half of an FP32 pattern), while FP16 has a 5-bit exponent and more fraction bits than BF16: finer steps, but it overflows above 65,504."
      description={`Bit layouts drawn to one scale: FP32 is 1 sign, 8 exponent and 23 fraction bits (bias 127); FP16 is 1, 5 and 10 (bias 15); BF16 is 1, 8 and 7 (bias 127). Now: ${ORDER.map((k) => `${FORMATS[k].name} ${hex(k, bits[k])} = ${showValue(decoded[k].value)} (${decoded[k].kind})`).join('; ')}. For π the chapter's patterns are 0x40490FDB, 0x4248 and 0x4049.`}
      controls={
        <>
          <div className="fk-seg">
            <label className="fk-seg__label" htmlFor={inputId}>
              Store a number in all three
            </label>
            <div className="fk-seg__row">
              <input
                id={inputId}
                type="text"
                inputMode="decimal"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  const v = Number(e.target.value.replace(/,/g, '').replace('−', '-'));
                  if (e.target.value.trim() !== '' && !Number.isNaN(v)) setAll(v, e.target.value);
                }}
                className="fk-num"
                style={{ width: 170, minHeight: 34, padding: '4px 8px', borderRadius: 8, border: `1.5px solid ${ui.ink}`, background: '#fffaf0', font: 'inherit' }}
              />
            </div>
          </div>
          <div className="fk-seg">
            <span className="fk-seg__label">Presets</span>
            <div className="fk-seg__row">
              {PRESETS.map((p) => (
                <Button
                  key={p.label}
                  onClick={() => {
                    setAll(p.x, p.label);
                    setText(Object.is(p.x, -0) ? '-0' : String(p.x));
                  }}
                >
                  {p.label}
                </Button>
              ))}
            </div>
          </div>
          {source && <Readout label="Typed number" value={source.label} />}
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Clickable bit patterns of FP32, FP16 and BF16">
          <KitStyle />
          {/* field key */}
          {[
            ['s', 'sign'],
            ['e', 'exponent'],
            ['f', 'fraction'],
          ].map(([k, l], i) => (
            <g key={k}>
              <rect x={X0 + i * 92} y={8} width={14} height={14} rx="3" fill={FIELD_FILL[k]} stroke={FIELD_INK[k]} />
              <text x={X0 + i * 92 + 20} y={19} fontSize={11 * fs} fontWeight="700" fill={FIELD_INK[k]}>
                {l}
              </text>
            </g>
          ))}
          {rows.map(({ fmt, f, top, lines }) => {
            const d = decoded[fmt];
            const e = err(fmt);
            const textY = top + lines * (cell + 16) + 2;
            return (
              <g key={fmt}>
                <text x={narrow ? X0 : X0 - 10} y={narrow ? top - 6 : top + cell / 2 + 5} textAnchor={narrow ? 'start' : 'end'} fontSize={14 * fs} fontWeight="800" fill={ui.ink}>
                  {f.name}
                </text>
                <text x={narrow ? X0 + 56 * fs : X0} y={top - 6} fontSize={10.5 * fs} fill={ui.ink2}>
                  {`1 + ${f.e} + ${f.m} bits, bias ${f.bias}`}
                  <tspan dx="10" fontWeight="800" fill={ui.ink} className="fk-num">
                    {hex(fmt, bits[fmt])}
                  </tspan>
                </text>
                {Array.from({ length: f.bits }, (_, i) => {
                  const line = Math.floor(i / perLine);
                  const cx = X0 + (i % perLine) * cell;
                  const cy = top + line * (cell + 16);
                  const v = Math.floor(bits[fmt] / 2 ** (f.bits - 1 - i)) % 2;
                  const fld = fieldOf(fmt, i);
                  const bitNo = f.bits - 1 - i;
                  return (
                    <g
                      key={i}
                      className="lg-click"
                      role="switch"
                      tabIndex={0}
                      aria-checked={v === 1}
                      aria-label={`${f.name} bit ${bitNo} (${fld === 's' ? 'sign' : fld === 'e' ? 'exponent' : 'fraction'}), now ${v}`}
                      onClick={() => flip(fmt, i)}
                      onKeyDown={(ev) => {
                        if (ev.key === 'Enter' || ev.key === ' ') {
                          ev.preventDefault();
                          flip(fmt, i);
                        }
                      }}
                    >
                      <rect x={cx + 1} y={cy} width={cell - 2} height={cell} rx="3" fill={FIELD_FILL[fld]} stroke={FIELD_INK[fld]} strokeWidth="1" />
                      <rect className="lg-click__hover" x={cx + 1} y={cy} width={cell - 2} height={cell} rx="3" fill={ui.accent} opacity="0" />
                      <text x={cx + cell / 2} y={cy + cell * 0.7} textAnchor="middle" fontSize={cell * 0.62} fontWeight="800" fill={levelColor(v)} className="fk-num" style={{ pointerEvents: 'none' }}>
                        {v}
                      </text>
                      {(bitNo % 4 === 0 || i === 0) && (
                        <text x={cx + cell / 2} y={cy + cell + 11} textAnchor="middle" fontSize={8.5 * fs} fill={ui.ink2} style={{ pointerEvents: 'none' }}>
                          {bitNo}
                        </text>
                      )}
                      <rect className="lg-click__focus" x={cx - 1} y={cy - 2} width={cell + 2} height={cell + 4} rx="4" fill="none" stroke={ui.accent} strokeWidth="2.2" />
                    </g>
                  );
                })}
                {fmt === 'fp32' && !narrow && (
                  <g style={{ pointerEvents: 'none' }}>
                    <rect x={X0 - 2} y={top - 4} width={16 * cell + 4} height={cell + 8} rx="6" fill="none" stroke={ui.accent} strokeWidth="1.6" strokeDasharray="5 4" />
                    <text x={X0 + 16 * cell + 8} y={top - 6} fontSize={10.5} fontWeight="700" fill={ui.accent}>
                      ← the top 16 bits hold the same sign and exponent fields as BF16
                    </text>
                  </g>
                )}
                <text x={X0} y={textY + 14 * fs} fontSize={11.5 * fs} fill={ui.ink2}>
                  <tspan fill={FIELD_INK.s} fontWeight="700">S = {d.S}</tspan>
                  <tspan dx="12" fill={FIELD_INK.e} fontWeight="700">E = {d.E}</tspan>
                  <tspan dx="12" fill={FIELD_INK.f} fontWeight="700">F = {d.F}</tspan>
                  {!narrow && (
                    <tspan dx="22" fill={ui.ink2}>
                      {formula(fmt, d)}
                    </tspan>
                  )}
                </text>
                <text x={X0} y={textY + 32 * fs} fontSize={13 * fs} fontWeight="800" fill={d.kind === 'nan' || d.kind === 'inf' ? ui.bad : ui.ink}>
                  = {showValue(d.value)}
                  <tspan dx="10" fontSize={11 * fs} fontWeight="600" fill={ui.ink2}>
                    {d.kind}
                    {e !== null && e > 0 ? `, off by ${e < 1e-3 ? e.toExponential(1) : (e * 100).toPrecision(2) + ' %'} from ${source.label}` : e === 0 ? `, exactly ${source.label}` : ''}
                    {d.kind === 'inf' && source && Number.isFinite(source.x) ? `: ${source.label} is too big for ${f.name}` : ''}
                  </tspan>
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </FigureFrame>
  );
}
