import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { decadeTicks, log10 } from '../kit/scales.js';
import { H100_DOCS, fmtOps, fmtRidge, h100Sheet } from './chipsModel.js';
import { RacStyle } from './chipParts.jsx';

// Aha: a spec sheet becomes a roofline in one division, but only after you pin down which document,
// which precision and dense or sparse. Each choice moves the ridge point; the grey roof is the H100's
// datasheet FP16 dense baseline, so the learner sees how far each choice moves it.

const W = 520;
const H = 250;
const M = { l: 54, r: 16, t: 16, b: 42 };
const xs = log10([1, 10000], [M.l, W - M.r]);
const ys = log10([1, 5000], [H - M.b, M.t]);

function roof(peak, bw) {
  const T = peak / 1e12;
  const B = bw / 1e12;
  const ridgeX = T / B;
  return `${xs(1)},${ys(B)} ${xs(ridgeX)},${ys(T)} ${xs(10000)},${ys(T)}`;
}

export default function SpecWorksheet() {
  const [doc, setDoc] = useState('datasheet');
  const [prec, setPrec] = useState('fp16');
  const [sparse, setSparse] = useState(false);
  const s = h100Sheet(doc, prec, sparse);
  const base = h100Sheet('datasheet', 'fp16', false);
  const docInfo = H100_DOCS[doc];
  const precLabel = prec === 'fp16' ? 'FP16 (16-bit float)' : 'FP8 (8-bit float)';
  const amber = s.preliminary ? 'rac-amber' : undefined;
  const T = s.peak / 1e12;

  return (
    <FigureFrame
      title="From spec sheet to roofline: the H100"
      kind="interactive"
      hint="Click the dashed answers in the worksheet to change the document, the precision and dense or sparse."
      caption="The ridge point is peak compute ÷ memory bandwidth: the operations a kernel must do per byte it reads before compute, not memory, limits it. Write down every condition before you divide."
      illustrative="the dense peaks are half the datasheet’s “with sparsity” figures. Amber cells are marked preliminary or “not finalized” in the 2022 whitepaper. The grey roof is the datasheet FP16 dense case."
      description={`H100 SXM from the ${docInfo.label}, ${precLabel}, ${sparse ? 'sparse' : 'dense'}: peak ${fmtOps(s.peak)} TFLOPS, HBM3 bandwidth ${s.bwText}, ridge point ${fmtRidge(s.ridge)} FLOP per byte${s.preliminary ? ' (preliminary figures)' : ''}. The datasheet FP16 dense baseline is ${fmtRidge(base.ridge)} FLOP per byte.`}
    >
      <RacStyle />
      <div className="rac-wrap">
        <table className="rac-sheet">
          <tbody>
            <tr>
              <th scope="row">Which document, which date?</th>
              <td>
                <button type="button" className="rac-cell" onClick={() => setDoc((d) => (d === 'datasheet' ? 'whitepaper' : 'datasheet'))} aria-label={`Document: ${docInfo.label}. Click to switch`}>
                  {docInfo.label}
                </button>
                <div style={{ fontSize: '0.8rem', color: ui.ink2, marginTop: 2 }}>{s.preliminary ? 'Its footnote: preliminary, subject to change' : 'Final figures for the shipping SXM part'}</div>
              </td>
            </tr>
            <tr>
              <th scope="row">Which precision?</th>
              <td>
                <button type="button" className="rac-cell" onClick={() => setPrec((p) => (p === 'fp16' ? 'fp8' : 'fp16'))} aria-label={`Precision: ${precLabel}. Click to switch`}>{precLabel}</button>
              </td>
            </tr>
            <tr>
              <th scope="row">Dense or sparse?</th>
              <td>
                <button type="button" className="rac-cell" onClick={() => setSparse((v) => !v)} aria-label={`${sparse ? 'Sparse' : 'Dense'}. Click to switch`}>{sparse ? 'Sparse (structured)' : 'Dense'}</button>
                {sparse && <div style={{ fontSize: '0.8rem', color: ui.bad, marginTop: 2 }}>Only for weights pruned to a fixed pattern of zeros. A dense matrix multiply never reaches it.</div>}
              </td>
            </tr>
            <tr className={amber}>
              <th scope="row">Peak compute</th>
              <td><strong>{fmtOps(s.peak)} TFLOPS</strong></td>
            </tr>
            <tr>
              <th scope="row">Memory level, capacity</th>
              <td>HBM3 beside the chip, 80 GB</td>
            </tr>
            <tr className={amber}>
              <th scope="row">Bandwidth of that level</th>
              <td><strong>{s.bwText}</strong></td>
            </tr>
            <tr>
              <th scope="row">Ridge point = peak ÷ bandwidth</th>
              <td>
                <strong style={{ color: ui.accent }}>{fmtRidge(s.ridge)} FLOP per byte</strong>
                <div style={{ fontSize: '0.8rem', color: ui.ink2 }}>{fmtOps(s.peak)} × 10¹² ÷ {(s.bw / 1e12).toFixed(2)} × 10¹² B/s</div>
              </td>
            </tr>
            <tr>
              <th scope="row">Power, and on what basis</th>
              <td>700 W, a TDP (“up to”, configurable)</td>
            </tr>
          </tbody>
        </table>
        <svg className="fk-svg" style={{ maxWidth: 560, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Roofline: ridge at ${fmtRidge(s.ridge)} FLOP per byte against a baseline of ${fmtRidge(base.ridge)}`}>
          {decadeTicks(1, 5000).map((v) => (
            <g key={`y${v}`}>
              <line x1={M.l} x2={W - M.r} y1={ys(v)} y2={ys(v)} stroke={ui.grid} />
              <text x={M.l - 6} y={ys(v) + 4} textAnchor="end" fontSize="12" fill={ui.ink2}>{v.toLocaleString('en-GB')}</text>
            </g>
          ))}
          {decadeTicks(1, 10000).map((v) => (
            <text key={`x${v}`} x={xs(v)} y={H - M.b + 17} textAnchor="middle" fontSize="12" fill={ui.ink2}>{v.toLocaleString('en-GB')}</text>
          ))}
          <text x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle" fontSize="12.5" fill={ui.ink}>FLOP per byte read from HBM</text>
          <text x="13" y={(M.t + H - M.b) / 2} textAnchor="middle" fontSize="12.5" fill={ui.ink} transform={`rotate(-90 13 ${(M.t + H - M.b) / 2})`}>TFLOPS</text>
          <polyline points={roof(base.peak, base.bw)} fill="none" stroke={ui.ink2} strokeWidth="2" strokeDasharray="5 4" opacity="0.6" />
          <polyline points={roof(s.peak, s.bw)} fill="none" stroke={ui.accent} strokeWidth="3.5" strokeLinejoin="round" />
          <line x1={xs(s.ridge)} x2={xs(s.ridge)} y1={ys(T)} y2={H - M.b} stroke={ui.accent} strokeDasharray="3 3" />
          <circle cx={xs(s.ridge)} cy={ys(T)} r="6" fill={ui.accent} stroke="#fff" strokeWidth="2" />
          <text x={xs(s.ridge) + (s.ridge > 1000 ? -8 : 8)} y={ys(T) + 20} textAnchor={s.ridge > 1000 ? 'end' : 'start'} fontSize="13" fontWeight="700" fill={ui.accent}>
            ridge {fmtRidge(s.ridge)}
          </text>
          <text x={xs(1.4)} y={ys(base.bw / 1e12 * 1.4) - 10} fontSize="12" fill={ui.ink2} transform={`rotate(-24 ${xs(1.4)} ${ys(base.bw / 1e12 * 1.4) - 10})`}>memory-bound</text>
        </svg>
      </div>
    </FigureFrame>
  );
}
