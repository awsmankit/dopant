import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { UTILISATION, firstToFill, fullAt, percent } from './fpgaModel.js';

// A real utilisation report drawn as bars. The learner drags the design-size handle to grow the design
// and watches which resource passes 100 % first: block RAM, long before the LUTs.

const W = 420;
const X0 = 104; // bar start
const X1 = 384; // 150 % of usage
const MAXPCT = 150;
const px = (pct) => X0 + ((X1 - X0) * Math.min(pct, MAXPCT)) / MAXPCT;
const SMIN = 1;
const SMAX = 2;
const SX0 = X0;
const SX1 = X1;
const sxOf = (s) => SX0 + ((SX1 - SX0) * (s - SMIN)) / (SMAX - SMIN);
const sOf = (x) => Math.min(SMAX, Math.max(SMIN, SMIN + ((x - SX0) / (SX1 - SX0)) * (SMAX - SMIN)));
const ROW0 = 96;
const ROWH = 44;
const fmt = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 1 });

export default function UtilisationFit() {
  const [scale, setScale] = useState(1);
  const svgRef = useRef(null);
  const first = firstToFill();
  const over = UTILISATION.filter((r) => percent(r, scale) > 100);
  const H = ROW0 + UTILISATION.length * ROWH + 26;

  return (
    <FigureFrame
      title="Does it fit? Look at every resource"
      kind="interactive"
      hint="Drag the orange handle to make the design bigger and watch which bar crosses 100 % first."
      caption={`Each bar is one kind of block, as a share of what the chip has. In this real report the LUTs are only 27 % used but the block RAM is 73 % used, so a design ${fullAt(first).toFixed(2)} times bigger already runs out of block RAM.`}
      illustrative="assumes every resource grows in proportion to the design. Numbers from a public Vivado 2020.2 report for a Kintex-7 XC7K325T design."
      description={`Design size ${scale.toFixed(2)} times the original. ${UTILISATION.map((r) => `${r.name}: ${fmt(percent(r, scale))} % of ${fmt(r.available)}`).join('; ')}. ${over.length ? `Does not fit: ${over.map((r) => r.name).join(', ')} over 100 %.` : 'Everything fits.'} Block RAM is the first to reach 100 %, at ${fullAt(first).toFixed(2)} times.`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: 640, margin: '0 auto' }} role="group" aria-label="Utilisation bars with a design-size handle">
        {/* design-size scale */}
        <text x={8} y={26} fontSize="12" fontWeight="800" fill={ui.ink}>
          design size
        </text>
        <line x1={SX0} x2={SX1} y1={30} y2={30} stroke={ui.ink2} strokeWidth="2" />
        {[1, 1.25, 1.5, 1.75, 2].map((s) => (
          <g key={s}>
            <line x1={sxOf(s)} x2={sxOf(s)} y1={25} y2={35} stroke={ui.ink2} />
            <text x={sxOf(s)} y={16} textAnchor="middle" fontSize="11" fill={ui.ink2} className="fk-num">
              ×{s}
            </text>
          </g>
        ))}
        <DragHandle
          svgRef={svgRef}
          x={sxOf(scale)}
          y={30}
          axis="x"
          onDrag={({ x }) => setScale(Math.round(sOf(x) * 100) / 100)}
          onStep={(dir, big) => setScale((s) => Math.min(SMAX, Math.max(SMIN, Math.round((s + dir * (big ? 0.25 : 0.05)) * 100) / 100)))}
          label="Design size"
          valueText={`${scale.toFixed(2)} times the original`}
        />
        <text x={8} y={46} fontSize="13" fontWeight="800" fill={ui.accent} className="fk-num">
          ×{scale.toFixed(2)}
        </text>

        {/* 100 % line */}
        <line x1={px(100)} x2={px(100)} y1={ROW0 - 26} y2={ROW0 + UTILISATION.length * ROWH - 10} stroke={ui.bad} strokeWidth="2" strokeDasharray="5 4" />
        <text x={px(100)} y={ROW0 - 32} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={ui.bad}>
          100 %: full
        </text>
        <text x={X0} y={ROW0 - 32} fontSize="11" fill={ui.ink2}>
          0 %
        </text>

        {UTILISATION.map((r, i) => {
          const p = percent(r, scale);
          const y = ROW0 + i * ROWH;
          const bad = p > 100;
          const isFirst = r === first;
          return (
            <g key={r.key}>
              <text x={X0 - 8} y={y + 4} textAnchor="end" fontSize="12.5" fontWeight={isFirst ? 800 : 600} fill={ui.ink}>
                {r.name}
              </text>
              <rect x={X0} y={y - 12} width={X1 - X0} height={24} rx="4" fill="#f1e2c6" />
              <rect x={X0} y={y - 12} width={Math.max(1.5, px(p) - X0)} height={24} rx="4" fill={bad ? ui.bad : isFirst ? ui.accent : ui.blue} opacity={bad ? 0.9 : 0.8} />
              <text x={Math.min(px(p), X1 - 60) + 6} y={y + 5} fontSize="12" fontWeight="800" fill={px(p) > X1 - 66 ? '#fff' : ui.ink} className="fk-num">
                {fmt(p)} %
              </text>
              <text x={X0} y={y + 26} fontSize="10.5" fill={ui.ink2} className="fk-num">
                {fmt(r.used * scale)} of {fmt(r.available)}
              </text>
            </g>
          );
        })}
        <text x={8} y={H - 10} fontSize="12" fontWeight="700" fill={over.length ? ui.bad : ui.ok}>
          {over.length ? `Does not fit: ${over.map((r) => r.name).join(', ')} over 100 %` : `Fits. Block RAM fills first, at ×${fullAt(first).toFixed(2)}`}
        </text>
      </svg>
    </FigureFrame>
  );
}
