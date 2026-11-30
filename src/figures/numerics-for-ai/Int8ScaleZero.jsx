import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { linear } from '../kit/scales.js';
import { ui, series } from '../kit/theme.js';
import { useNarrow } from '../ai/useNarrow.js';
import { HaloText } from '../ai/PlotAxes.jsx';
import { EXAMPLE, quantizeAsym, quantizeSym } from './numericsModel.js';

// Six real numbers quantized to 8 bits two ways (numericsModel, tested against the chapter's worked
// example): asymmetric, r = S × (q − Z) with codes 0..255, and symmetric, r = S × q with codes −127..127.
// The learner drags the numbers; both code combs and a zoomed strip around the picked number update.

const DOM = [-2.6, 2.6];
const C_ASYM = series[2];
const C_SYM = series[4];
const f4 = (v) => (Math.abs(v) < 5e-5 ? '0' : v.toFixed(4).replace('-', '−'));
const f2 = (v) => v.toFixed(2).replace('-', '−');

export default function Int8ScaleZero() {
  const [xs, setXs] = useState(EXAMPLE);
  const [pick, setPick] = useState(3);
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const W = narrow ? 390 : 720;
  const L = narrow ? 16 : 24;
  const R = W - (narrow ? 16 : 24);
  const x = linear(DOM, [L, R]);
  const fs = narrow ? 13 : 12;

  const a = quantizeAsym(xs);
  const s = quantizeSym(xs);
  const v = xs[pick];
  const yData = 46;
  const yA = 128;
  const yS = 206;
  const yZ = 292;
  const H = yZ + 132;

  const dataMin = Math.min(...xs);
  const dataMax = Math.max(...xs);

  // zoom strip: a window of ±4.5 asymmetric steps around the picked value
  const half = 4.5 * Math.max(a.S, 1e-6);
  const z = linear([v - half, v + half], [L + 8, R - 8]);
  const levels = (S, Z, qmin, qmax) => {
    const out = [];
    for (let q = Math.ceil((v - half) / S + Z); q <= Math.floor((v + half) / S + Z); q++) if (q >= qmin && q <= qmax) out.push({ q, r: S * (q - Z) });
    return out;
  };
  const la = levels(a.S, a.Z, 0, 255);
  const ls = levels(s.S, 0, -127, 127);

  const comb = (S, Z, qmin, qmax, y, color) => {
    const lines = [];
    for (let q = qmin; q <= qmax; q++) {
      const r = S * (q - Z);
      lines.push(<line key={q} x1={x(r)} x2={x(r)} y1={y - (q % 16 === 0 ? 12 : 7)} y2={y} stroke={color} strokeWidth="0.7" opacity="0.8" />);
    }
    return lines;
  };

  return (
    <FigureFrame
      title="Scale and zero point"
      kind="interactive"
      hint="Drag the dots on the top line. Click a dot to zoom in on it, and compare the two rows of 8-bit codes."
      caption="Asymmetric quantization stretches the 256 codes from the smallest to the largest number, and the zero point is the code that means exactly 0. Symmetric quantization centres the codes on 0, so when the numbers are lopsided part of the codes is never used and every step is wider."
      description={`Numbers ${xs.map(f2).join(', ')}. Asymmetric (codes 0 to 255): scale ${a.S.toFixed(6)}, zero point ${a.Z}, codes ${a.q.join(', ')}, largest error ${f4(a.maxErr)}. Symmetric (codes −127 to 127): scale ${s.S.toFixed(6)}, codes ${s.q.join(', ')}, largest error ${f4(s.maxErr)}. Picked number ${f2(v)}: asymmetric code ${a.q[pick]} returns ${f4(a.dq[pick])}, symmetric code ${s.q[pick]} returns ${f4(s.dq[pick])}.`}
      controls={
        <>
          <Readout label="Asymmetric scale S" value={a.S.toFixed(5)} />
          <Readout label="Zero point Z" value={a.Z} />
          <Readout label="Asym largest error" value={`${f4(a.maxErr)} (S/2 = ${f4(a.S / 2)})`} />
          <Readout label="Symmetric scale S" value={s.S.toFixed(5)} />
          <Readout label="Sym largest error" value={`${f4(s.maxErr)} (S/2 = ${f4(s.S / 2)})`} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: 780, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Six numbers on a line and their 8-bit codes in two schemes">
        {/* data line */}
        <text x={L} y={14} fontSize={fs + 0.5} fontWeight="800" fill={ui.ink}>
          Your numbers
        </text>
        <line x1={L} x2={R} y1={yData} y2={yData} stroke={ui.ink} strokeWidth="1.5" />
        {[-2, -1, 0, 1, 2].map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={yData} y2={yData + 5} stroke={ui.ink} />
            <text x={x(t)} y={yData + 18} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>
              {String(t).replace('-', '−')}
            </text>
          </g>
        ))}
        {/* drop lines from each number to both code rows */}
        {xs.map((val, i) => (
          <g key={`drop${i}`} opacity={i === pick ? 1 : 0.35}>
            <line x1={x(val)} x2={x(a.dq[i])} y1={yData + 22} y2={yA - 16} stroke={C_ASYM} strokeWidth="1.2" strokeDasharray="3 3" />
            <line x1={x(val)} x2={x(s.dq[i])} y1={yData + 22} y2={yS - 16} stroke={C_SYM} strokeWidth="1.2" strokeDasharray="3 3" />
          </g>
        ))}
        {/* asymmetric row */}
        <text x={L} y={yA - 30} fontSize={fs} fontWeight="800" fill={C_ASYM}>
          Asymmetric: codes 0 … 255, r = S × (q − Z)
        </text>
        <rect x={x(a.lo)} y={yA - 12} width={x(a.hi) - x(a.lo)} height="12" fill={C_ASYM} opacity="0.12" />
        {comb(a.S, a.Z, 0, 255, yA, C_ASYM)}
        <line x1={L} x2={R} y1={yA} y2={yA} stroke={ui.ink} />
        <HaloText x={x(a.lo)} y={yA + 15} textAnchor="middle" fontSize={fs - 1.5} fontWeight="700" fill={C_ASYM}>
          0
        </HaloText>
        <HaloText x={x(a.hi)} y={yA + 15} textAnchor="middle" fontSize={fs - 1.5} fontWeight="700" fill={C_ASYM}>
          255
        </HaloText>
        <line x1={x(0)} x2={x(0)} y1={yA - 16} y2={yA + 4} stroke={ui.ink} strokeWidth="2" />
        <HaloText x={x(0)} y={yA + 28} textAnchor="middle" fontSize={fs - 1.5} fontWeight="700" fill={ui.ink}>
          Z = {a.Z} means exactly 0
        </HaloText>
        {/* symmetric row */}
        <text x={L} y={yS - 30} fontSize={fs} fontWeight="800" fill={C_SYM}>
          Symmetric: codes −127 … 127, r = S × q
        </text>
        {dataMin > s.lo + 1e-9 && <rect x={x(s.lo)} y={yS - 14} width={x(dataMin) - x(s.lo)} height="14" fill={ui.bad} opacity="0.14" />}
        {dataMax < s.hi - 1e-9 && <rect x={x(dataMax)} y={yS - 14} width={x(s.hi) - x(dataMax)} height="14" fill={ui.bad} opacity="0.14" />}
        {comb(s.S, 0, -127, 127, yS, C_SYM)}
        <line x1={L} x2={R} y1={yS} y2={yS} stroke={ui.ink} />
        <HaloText x={x(s.lo)} y={yS + 15} textAnchor="middle" fontSize={fs - 1.5} fontWeight="700" fill={C_SYM}>
          −127
        </HaloText>
        <HaloText x={x(s.hi)} y={yS + 15} textAnchor="middle" fontSize={fs - 1.5} fontWeight="700" fill={C_SYM}>
          127
        </HaloText>
        {(dataMin > s.lo + 0.05 || dataMax < s.hi - 0.05) && (
          <HaloText x={dataMin > s.lo + 0.05 ? (x(s.lo) + x(dataMin)) / 2 : (x(dataMax) + x(s.hi)) / 2} y={yS + 28} textAnchor="middle" fontSize={fs - 1.5} fontWeight="700" fill={ui.bad}>
            codes never used
          </HaloText>
        )}
        {/* zoom strip around the picked number */}
        <rect x={L} y={yZ - 34} width={R - L} height={160} rx="8" fill="#fffaf0" stroke={ui.accent} strokeWidth="1.5" />
        <text x={L + 8} y={yZ - 14} fontSize={fs} fontWeight="800" fill={ui.ink}>
          Zoom on {f2(v)}: every code nearby
        </text>
        {[
          [la, yZ + 26, C_ASYM, a, 'Asymmetric'],
          [ls, yZ + 84, C_SYM, s, 'Symmetric'],
        ].map(([lv, y, color, res, k]) => {
          const back = res.dq[pick];
          return (
            <g key={k}>
              <text x={L + 8} y={y - 16} fontSize={fs - 1} fontWeight="700" fill={color}>
                {k}: code {res.q[pick]} comes back as {f4(back)}, error {f4(back - v)}
              </text>
              <line x1={L + 8} x2={R - 8} y1={y} y2={y} stroke={ui.ink2} />
              {lv.map((l) => (
                <g key={l.q}>
                  <line x1={z(l.r)} x2={z(l.r)} y1={y - 8} y2={y + 8} stroke={color} strokeWidth="2" />
                  <text x={z(l.r)} y={y + 21} textAnchor="middle" fontSize={fs - 2.5} fill={color} className="fk-num">
                    {l.q}
                  </text>
                </g>
              ))}
              <circle cx={z(back)} cy={y} r="6.5" fill="none" stroke={color} strokeWidth="2.5" />
            </g>
          );
        })}
        <line x1={z(v)} x2={z(v)} y1={yZ + 14} y2={yZ + 96} stroke={ui.accent} strokeWidth="2" />
        <HaloText x={z(v)} y={yZ + 120} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill={ui.accent}>
          true value {f4(v)}
        </HaloText>
        {/* draggable numbers, drawn last so they sit on top */}
        {xs.map((val, i) => (
          <g key={i} onPointerDownCapture={() => setPick(i)} onFocus={() => setPick(i)}>
          <DragHandle
            svgRef={svgRef}
            x={x(val)}
            y={yData}
            axis="x"
            hitRadius={14}
            label={`Number ${i + 1}`}
            valueText={`${f2(val)}: asymmetric code ${a.q[i]}, symmetric code ${s.q[i]}`}
            onDrag={(p) => {
              setPick(i);
              const nv = Math.round(Math.max(-2.5, Math.min(2.5, x.invert(p.x))) * 100) / 100;
              setXs((old) => old.map((o, k) => (k === i ? nv : o)));
            }}
            onStep={(dir, big) => {
              setPick(i);
              setXs((old) => old.map((o, k) => (k === i ? Math.round(Math.max(-2.5, Math.min(2.5, o + dir * (big ? 0.1 : 0.01))) * 100) / 100 : o)));
            }}
          >
            <circle r={i === pick ? 9 : 7} fill={i === pick ? ui.accent : '#f3b98f'} stroke="#fff" strokeWidth="2" />
          </DragHandle>
          </g>
        ))}
        {xs.map((val, i) => (
          <HaloText key={`l${i}`} x={x(val)} y={yData - 14} textAnchor="middle" fontSize={i === pick ? fs : fs - 2} fontWeight={i === pick ? 800 : 600} fill={i === pick ? ui.accent : ui.ink2}>
            {f2(val)}
          </HaloText>
        ))}
      </svg>
    </FigureFrame>
  );
}
