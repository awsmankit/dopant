import { useId, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { FORMATS, decode, encode, landmarks, stats, toBits, fromBits, bitWidth, showValue } from './formatsModel.js';
import { useNarrow } from './useNarrow.js';

// Every format's bit fields drawn to one bit scale. Each bit is clickable; the value is decoded live by
// formatsModel (tested against IEEE 754 and the OCP specs). Preset buttons put every format at the same
// landmark (1.0, the largest value, the next value after 1.0) so the trade-off reads across the rows.

const COL = { sign: '#8e1f6b', exp: ui.blue, man: ui.ok, unused: '#b9a988' };
const digitsFor = (f) => (f.int ? 4 : Math.ceil((f.m + 1) * Math.log10(2)) + 3);

function fieldOf(f, i) {
  if (f.int) return i === 0 ? 'sign' : 'man';
  if (i === 0) return 'sign';
  if (i <= f.e) return 'exp';
  return 'man';
}

function initial(kind) {
  return Object.fromEntries(
    FORMATS.map((f) => {
      const L = landmarks(f);
      if (f.int) return [f.id, kind === 'max' ? 127 : kind === 'next' ? 2 : 1];
      const b = { one: L.oneBits, max: L.maxBits, next: L.nextBits, minSub: L.minSubBits }[kind];
      return [f.id, b];
    }),
  );
}

function explain(f, bits) {
  const d = decode(f, bits);
  const b = toBits(bits, bitWidth(f));
  if (f.int) {
    const terms = b.map((v, i) => (v ? (i === 0 ? '−128' : String(2 ** (7 - i))) : null)).filter(Boolean);
    return `Two's complement: the top bit is worth −128 and the others 64, 32, … 1. Set bits: ${terms.length ? terms.join(' + ') : 'none'} = ${d.value}. Spacing is always 1, so small values have large relative error.`;
  }
  const ebits = b.slice(1, 1 + f.e).join('');
  const mbits = b.slice(1 + f.e).join('');
  const sgn = d.sign ? '−' : '+';
  if (d.kind === 'infinity') return `Exponent ${ebits} is all ones and the mantissa is zero: ${sgn}infinity (IEEE-style formats reserve the top exponent).`;
  if (d.kind === 'NaN') return `Exponent ${ebits} with mantissa ${mbits} is NaN, not a number.${f.specials === 'fn' ? ' E4M3 keeps only this one NaN pattern and no infinities, so the top exponent still holds normal values up to 448.' : ''}`;
  if (d.kind === 'zero') return `Exponent and mantissa all zero: ${sgn}0.`;
  if (d.kind === 'subnormal')
    return `Exponent ${ebits} = 0 means subnormal: no hidden 1, fixed exponent 1 − ${f.bias} = ${d.exp}. Mantissa ${mbits} = ${d.F}/${2 ** f.m}. Value = ${sgn}2^${d.exp} × ${showValue(d.significand, 6)} = ${showValue(d.value, digitsFor(f))}.`;
  return `Sign ${d.sign} (${sgn}). Exponent ${ebits} = ${d.E}, minus bias ${f.bias} = ${d.exp}. Mantissa ${mbits} gives 1 + ${d.F}/${2 ** f.m} = ${showValue(d.significand, 8)}. Value = ${sgn}2^${d.exp} × ${showValue(d.significand, 8)} = ${showValue(d.value, digitsFor(f))}.`;
}

export default function FormatBitLayouts() {
  const [pat, setPat] = useState(() => initial('one'));
  const [sel, setSel] = useState('bf16');
  const [cursor, setCursor] = useState({});
  const [typed, setTyped] = useState('');
  const narrow = useNarrow(700);
  const inputId = useId();

  const cell = narrow ? 13 : 13.5;
  const nameW = narrow ? 0 : 112;
  const bitsX = narrow ? 14 : nameW + 8;
  const colVal = bitsX + 32 * cell + 14;
  const W = narrow ? bitsX + 32 * cell + 14 : colVal + 330;
  const rowH = narrow ? 64 : 46;
  const top = 44;
  const H = top + FORMATS.length * rowH + 6;

  const toggle = (f, i) => {
    const w = bitWidth(f);
    const arr = toBits(pat[f.id], w);
    arr[i] ^= 1;
    setPat({ ...pat, [f.id]: fromBits(arr) });
    setSel(f.id);
    setCursor({ ...cursor, [f.id]: i });
  };

  const onKey = (f) => (e) => {
    const w = bitWidth(f);
    const c = cursor[f.id] ?? 0;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setCursor({ ...cursor, [f.id]: Math.max(0, Math.min(w - 1, c + (e.key === 'ArrowRight' ? 1 : -1))) });
      setSel(f.id);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      toggle(f, c);
    }
  };

  const setAll = (kind) => setPat(initial(kind));
  const encodeAll = (txt) => {
    setTyped(txt);
    const x = Number(txt);
    if (txt.trim() === '' || Number.isNaN(x)) return;
    setPat(Object.fromEntries(FORMATS.map((f) => [f.id, encode(f, x)])));
  };

  const selF = FORMATS.find((f) => f.id === sel);
  const typedX = Number(typed);
  const showErr = typed.trim() !== '' && Number.isFinite(typedX) && typedX !== 0;

  return (
    <FigureFrame
      title="How each format spends its bits"
      kind="interactive"
      hint="Click any bit to flip it, or press “Largest value” and “1 + one step” to compare range and precision across every format."
      caption="Exponent bits buy range and mantissa bits buy precision. FP16 and BF16 are both 16 bits: BF16 moves three bits from the mantissa to the exponent, so it reaches 3.4 × 10^38 like FP32 but its step after 1.0 is 8 times coarser."
      description={`Bit layouts drawn to one scale: FP32 1+8+23, TF32 1+8+10 in a 32-bit container, FP16 1+5+10, BF16 1+8+7, FP8 E5M2 1+5+2, FP8 E4M3 1+4+3, FP6 E3M2 1+3+2, FP6 E2M3 1+2+3, FP4 E2M1 1+2+1, INT8 8-bit two's complement. Maximum values: FP32 3.40e38, FP16 65,504, BF16 3.39e38, E5M2 57,344, E4M3 448, E3M2 28, E2M3 7.5, E2M1 6, INT8 127. Current values: ${FORMATS.map((f) => `${f.name} ${showValue(decode(f, pat[f.id]).value, digitsFor(f))}`).join(', ')}.`}
      controls={
        <>
          <div style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>Set every format to</span>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              <Button onClick={() => setAll('one')}>1.0</Button>
              <Button onClick={() => setAll('next')}>1 + one step</Button>
              <Button onClick={() => setAll('max')}>Largest value</Button>
              <Button onClick={() => setAll('minSub')}>Smallest above 0</Button>
            </div>
          </div>
          <div style={{ display: 'grid', gap: 4 }}>
            <label htmlFor={inputId} style={{ fontSize: '0.85rem', fontWeight: 700 }}>
              Round a number into every format
            </label>
            <input
              id={inputId}
              type="text"
              inputMode="decimal"
              placeholder="e.g. 3.14159 or 70000"
              value={typed}
              onChange={(e) => encodeAll(e.target.value)}
              style={{ font: 'inherit', padding: '6px 10px', borderRadius: 8, border: '1.5px solid #dfc59a', width: 190, background: '#fffaf0' }}
            />
          </div>
          <p style={{ margin: 0, flexBasis: '100%', fontSize: '0.92rem' }} aria-live="polite">
            <strong>{selF.name}:</strong> {explain(selF, pat[sel])}
          </p>
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Bit layouts of ten number formats; each row is focusable, arrow keys move between bits and space flips one">
        {/* legend and column heads */}
        {[
          ['sign', 'sign'],
          ['exp', 'exponent (range)'],
          ['man', 'mantissa (precision)'],
        ].map(([k, label], i) => (
          <g key={k} transform={`translate(${bitsX + i * (narrow ? 120 : 140)} 14)`}>
            <rect width="12" height="12" rx="2" fill={COL[k]} />
            <text x="17" y="10.5" fontSize="12" fontWeight="700" fill={COL[k]}>
              {label}
            </text>
          </g>
        ))}
        {!narrow && (
          <g fontSize="11.5" fontWeight="700" fill={ui.ink2}>
            <text x={colVal} y={36}>value now</text>
            <text x={colVal + 128} y={36}>max</text>
            <text x={colVal + 228} y={36}>gap after 1.0</text>
          </g>
        )}
        {FORMATS.map((f, r) => {
          const w = bitWidth(f);
          const bits = toBits(pat[f.id], w);
          const d = decode(f, pat[f.id]);
          const st = stats(f);
          const y0 = top + r * rowH + (narrow ? 20 : 4);
          const on = sel === f.id;
          const fields = f.int ? [['sign', 1], ['man', 7]] : [['sign', 1], ['exp', f.e], ['man', f.m]];
          let fx = 0;
          return (
            <g key={f.id} tabIndex={0} role="group" aria-label={`${f.name}, value ${showValue(d.value, digitsFor(f))}`} onKeyDown={onKey(f)} onFocus={() => setSel(f.id)} className="fk-drag">
              {on && <rect x={2} y={y0 - (narrow ? 20 : 6)} width={W - 4} height={rowH - 2} rx="8" fill="#fff3df" stroke={ui.accent} strokeWidth="1.5" />}
              {narrow ? (
                <text x={bitsX} y={y0 - 6} fontSize="13" fontWeight="800" fill={ui.ink}>
                  {f.name} = <tspan fill={ui.accent}>{showValue(d.value, digitsFor(f))}</tspan>
                  <tspan fontSize="11.5" fontWeight="600" fill={ui.ink2}>
                    {'  '}max {showValue(st.max, 3)}, gap {showValue(st.gapAtOne, 3)}
                  </tspan>
                </text>
              ) : (
                <text x={8} y={y0 + 14} fontSize="13.5" fontWeight="800" fill={ui.ink}>
                  {f.name}
                </text>
              )}
              {bits.map((b, i) => {
                const k = fieldOf(f, i);
                const cx = bitsX + i * cell;
                const focused = on && (cursor[f.id] ?? -1) === i;
                return (
                  <g key={i} onClick={() => toggle(f, i)} style={{ cursor: 'pointer' }}>
                    <rect x={cx + 0.5} y={y0} width={cell - 1} height={20} rx="2.5" fill={b ? COL[k] : '#fffaf0'} stroke={COL[k]} strokeWidth={focused ? 2.5 : 1} />
                    <text x={cx + cell / 2} y={y0 + 14} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={b ? '#fff' : COL[k]} style={{ pointerEvents: 'none' }}>
                      {b}
                    </text>
                  </g>
                );
              })}
              {f.container > w &&
                Array.from({ length: f.container - w }, (_, i) => (
                  <rect key={`u${i}`} x={bitsX + (w + i) * cell + 0.5} y={y0} width={cell - 1} height={20} rx="2.5" fill="#efe4cf" stroke={COL.unused} strokeDasharray="2 2" />
                ))}
              {f.container > w && (
                <text x={bitsX + (w + (f.container - w) / 2) * cell} y={y0 + 14} textAnchor="middle" fontSize="10" fill={ui.ink2}>
                  unused
                </text>
              )}
              {fields.map(([k, n]) => {
                const x0 = bitsX + fx * cell;
                fx += n;
                return (
                  <text key={k} x={x0 + (n * cell) / 2} y={y0 + 33} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={COL[k]}>
                    {n}
                  </text>
                );
              })}
              {!narrow && (
                <g fontSize="13" fontWeight="700">
                  <text x={colVal} y={y0 + 14} fill={ui.accent} className="fk-num">
                    {showValue(d.value, digitsFor(f))}
                  </text>
                  <text x={colVal + 128} y={y0 + 14} fill={ui.ink}>
                    {showValue(st.max, 3)}
                  </text>
                  <text x={colVal + 228} y={y0 + 14} fill={ui.ink}>
                    {showValue(st.gapAtOne, 3)}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      {showErr && (
        <p style={{ margin: '0 16px 10px', fontSize: '0.88rem', color: ui.ink2 }}>
          Rounding {typed}: {FORMATS.map((f) => `${f.name} ${showValue(decode(f, encode(f, typedX)).value, digitsFor(f))}`).join(' · ')}. FP32, TF32, FP16 and BF16 overflow to infinity; the 8-bit and smaller formats saturate at their largest value.
        </p>
      )}
    </FigureFrame>
  );
}
